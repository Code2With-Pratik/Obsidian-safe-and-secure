import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isCallParticipant } from "@/lib/call-access";

/**
 * Records a decline from the authenticated user. If every invitee has now
 * declined and nobody has joined, the call flips to `rejected`.
 */
export async function POST(req: Request) {
  let body: { sessionId?: string } = {};
  try {
    body = await req.json();
  } catch {
    /* empty body — handled below */
  }
  const { sessionId } = body;
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId required" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { data: session, error: fetchErr } = await supabase
    .from("call_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();
  if (fetchErr || !session) {
    return NextResponse.json({ error: "Call not found" }, { status: 404 });
  }
  if (!isCallParticipant(session, user.id)) {
    return NextResponse.json({ error: "Not a participant in this call" }, { status: 403 });
  }
  if (session.status !== "ringing" && session.status !== "active") {
    return NextResponse.json({ session });
  }

  const declined: string[] = Array.isArray(session.declined) ? session.declined : [];
  if (!declined.includes(user.id)) declined.push(user.id);

  const participants: string[] = Array.isArray(session.participants) ? session.participants : [];
  const joined: string[] = Array.isArray(session.joined) ? session.joined : [];
  // Has every invitee responded with a decline? Initiator is in `joined`
  // automatically, so the check is "no other joined participant AND every
  // invitee declined".
  const everyoneDeclined =
    participants.length > 0 &&
    participants.every((p) => declined.includes(p)) &&
    joined.filter((id) => id !== session.initiator_id).length === 0;

  const next = everyoneDeclined
    ? { declined, status: "rejected", ended_at: new Date().toISOString() }
    : { declined };

  const { data: updated, error: updErr } = await supabase
    .from("call_sessions")
    .update(next)
    .eq("id", sessionId)
    .select("*")
    .single();
  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 500 });
  }

  // If the call truly closed out as rejected, post a chat message for it
  // so the caller's history shows "Outgoing call · rejected".
  if (everyoneDeclined) {
    try {
      await supabase.from("messages").insert({
        chat_id: session.chat_id,
        author_id: session.initiator_id,
        kind: "call",
        content: "",
        status: "sent",
        payload: {
          call: {
            sessionId: session.id,
            direction: "outgoing",
            status: "rejected",
            durationSec: 0,
            video: session.kind === "video",
            ghost: !!session.is_ghost
          }
        }
      });
    } catch (err) {
      console.warn("[calls/decline] message insert failed:", err);
    }
  }

  const ch = supabase.channel(`call:${sessionId}`);
  await ch.send({
    type: "broadcast",
    event: "call:declined",
    payload: {
      sessionId,
      userId: user.id,
      rejected: everyoneDeclined
    }
  });
  await supabase.removeChannel(ch);

  return NextResponse.json({ session: updated });
}
