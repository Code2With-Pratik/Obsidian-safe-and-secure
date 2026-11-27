import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { createClient } from "@/lib/supabase/server";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { isCallParticipant } from "@/lib/call-access";
import { z } from "zod";

const roomIdPattern = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const roomPattern = new RegExp(`^(ghost|call)-(${roomIdPattern})(-[a-z0-9]+)?$`);
const tokenRequest = z.object({ roomName: z.string().max(128) });

/**
 * Mints a short-lived LiveKit access token for the authenticated user, scoped
 * to a single room. The client calls this from the active-call page right
 * before connecting to a `LiveKitRoom`.
 *
 * Required env vars (set in `.env.local`):
 *   LIVEKIT_URL              (e.g. wss://your-project.livekit.cloud)
 *   LIVEKIT_API_KEY
 *   LIVEKIT_API_SECRET
 *   NEXT_PUBLIC_LIVEKIT_URL  (same wss URL, exposed to the browser)
 */
export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = tokenRequest.safeParse(await readBoundedJson(req, 4096).catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Valid room name required" }, { status: 400 });
  }
  const { roomName } = body.data;
  const room = roomPattern.exec(roomName);
  if (!room || (room[1] === "ghost" ? !!room[3] : !room[3])) {
    return NextResponse.json({ error: "Valid room name required" }, { status: 400 });
  }
  const [, kind, roomId] = room;

  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const url = process.env.LIVEKIT_URL ?? process.env.NEXT_PUBLIC_LIVEKIT_URL;
  if (!apiKey || !apiSecret || !url) {
    return NextResponse.json({ error: "Calls are unavailable" }, { status: 503 });
  }

  let identity = user.id;
  let displayName: string;
  let metadata: string;

  if (kind === "ghost") {
    const [{ data: membership }, { data: ghostRoom }] = await Promise.all([
      supabase
        .from("ghost_room_members")
        .select("ghost_handle, ghost_hue, ghost_seed")
        .eq("room_id", roomId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("ghost_rooms")
        .select("expires_at")
        .eq("id", roomId)
        .maybeSingle()
    ]);
    if (!membership || !ghostRoom || (
      ghostRoom.expires_at && Date.parse(ghostRoom.expires_at) <= Date.now()
    )) {
      return NextResponse.json(
        { error: "Not a member of an open ghost room" },
        { status: 403 }
      );
    }
    identity = membership.ghost_handle;
    displayName = membership.ghost_handle;
    metadata = JSON.stringify({
      ghost: true,
      hue: membership.ghost_hue,
      seed: membership.ghost_seed
    });
  } else {
    const { data: session } = await supabase
        .from("call_sessions")
        .select("initiator_id, participants, joined")
        .eq("room_name", roomName)
        .eq("chat_id", roomId)
        .in("status", ["ringing", "active"])
        .maybeSingle();
    if (!session || !isCallParticipant(session, user.id) || !session.joined?.includes(user.id)) {
      return NextResponse.json({ error: "Not a participant in this call" }, { status: 403 });
    }
    const { data: blocks, error: blockError } = await supabase.from("blocked_users")
      .select("blocked_id, blocker_id")
      .or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`);
    const peers = new Set([session.initiator_id, ...session.joined]);
    if (blockError || blocks?.some((block) =>
      peers.has(block.blocker_id === user.id ? block.blocked_id : block.blocker_id)
    )) {
      return NextResponse.json({ error: "Call unavailable" }, { status: 403 });
    }

    const { data: profile } = await supabase
      .from("public_profiles")
      .select("name, username, avatar")
      .eq("id", user.id)
      .maybeSingle();
    displayName = profile?.name ?? profile?.username ?? "Guest";
    metadata = JSON.stringify({ avatar: profile?.avatar ?? null });
  }

  const at = new AccessToken(apiKey, apiSecret, {
    identity,
    name: displayName,
    metadata,
    ttl: "15m"
  });
  at.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true
  });

  const token = await at.toJwt();
  return NextResponse.json({ token, url }, {
    headers: { "Cache-Control": "private, no-store" }
  });
}
