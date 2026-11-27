import { NextResponse } from "next/server";
import { CHAT_MEDIA_BUCKET, isChatMediaObject } from "@/lib/chat-media";
import { createClient } from "@/lib/supabase/server";

const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const object = new URL(request.url).searchParams.get("object");
  if (!object || !isChatMediaObject(object)) {
    return NextResponse.json({ error: "Invalid media reference" }, { status: 400, headers: privateHeaders });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401, headers: privateHeaders });
  }

  // Sign as the requesting user so Storage enforces the source's current
  // membership, delivery state and expiry.
  const { data, error } = await supabase.storage.from(CHAT_MEDIA_BUCKET).createSignedUrl(object, 120);
  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: "Media unavailable" }, { status: 404, headers: privateHeaders });
  }
  return NextResponse.redirect(data.signedUrl, { headers: privateHeaders });
}
