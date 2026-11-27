import { NextResponse } from "next/server";
import { z } from "zod";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { checkProviderQuota } from "@/lib/provider-quota";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
// TTS streams audio — keep the request open until the model finishes.
export const maxDuration = 30;

const voiceBody = z.object({
  text: z.string().trim().min(1),
  voiceId: z.string().regex(/^[a-zA-Z0-9]{1,64}$/).optional()
});

/**
 *  POST /api/ai/voice
 *
 *  Body: { text: string, voiceId?: string }
 *  Response: streaming audio/mpeg from ElevenLabs.
 *
 *  We proxy through the server instead of letting the browser call
 *  ElevenLabs directly because the API key is a server secret. The
 *  response stream is forwarded byte-for-byte so the client can play
 *  audio chunks as soon as they arrive (low TTFA — under 200ms on the
 *  turbo model).
 */
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI voice is unavailable" },
      { status: 503 }
    );
  }

  let input: unknown;
  try {
    input = await readBoundedJson(req, 32 * 1024);
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: "Request too large" }, { status: 413 });
    }
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = voiceBody.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid text or voice ID" }, { status: 400 });
  }
  const { text } = parsed.data;
  const limited = await checkProviderQuota(supabase, "ai-voice");
  if (limited) return limited;
  // Cap to ~1 minute of speech to avoid blowing the user's TTS quota on a
  // runaway response. The model is instructed to keep replies brief but
  // belt-and-braces.
  const safeText = text.length > 1500 ? text.slice(0, 1500) + "…" : text;

  const voiceId =
    parsed.data.voiceId ||
    process.env.ELEVENLABS_VOICE_ID ||
    "21m00Tcm4TlvDq8ikWAM"; // "Rachel" — built-in default
  const modelId = process.env.ELEVENLABS_MODEL_ID || "eleven_turbo_v2_5";

  const upstream = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream`,
    {
      method: "POST",
      redirect: "error",
      signal: req.signal,
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg"
      },
      body: JSON.stringify({
        text: safeText,
        model_id: modelId,
        // Default voice settings tuned for natural conversational tone.
        // `stability=0.5` keeps the voice steady without being monotone,
        // `similarity_boost=0.75` preserves the clone's character, and
        // `style=0.3` adds a touch of expressiveness for short replies.
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.3,
          use_speaker_boost: true
        }
      })
    }
  ).catch(() => null);

  if (!upstream?.ok || !upstream.body) {
    await upstream?.body?.cancel().catch(() => undefined);
    return NextResponse.json(
      { error: "AI voice could not generate audio. Please try again." },
      { status: 502 }
    );
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no"
    }
  });
}
