/**
 * Server-side Klipy proxy.
 *
 *   GET /api/klipy/gifs              → trending GIFs
 *   GET /api/klipy/gifs?q=hello      → search GIFs
 *   GET /api/klipy/stickers[?q=...]
 *   GET /api/klipy/clips[?q=...]      (memes)
 *
 * Calling Klipy from the browser hits CORS — this proxy avoids that AND
 * keeps the API key off the client bundle. The key is read from env var
 * KLIPY_API_KEY (server-only).
 */
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const VALID_KINDS = new Set(["gifs", "stickers", "clips"]);

export const runtime = "edge"; // fast cold start, low overhead
export const dynamic = "force-dynamic"; // never cache search at the edge

export async function GET(
  req: Request,
  context: { params: Promise<{ kind: string }> }
) {
  const { kind } = await context.params;
  if (!VALID_KINDS.has(kind)) {
    return NextResponse.json(
      { error: "Invalid media kind" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const apiKey = process.env.KLIPY_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "Media search is unavailable" }, { status: 503 });
  }

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 200);
  const limit = Math.min(48, Math.max(1, Math.trunc(Number(url.searchParams.get("limit"))) || 24));
  const page = Math.min(1000, Math.max(1, Math.trunc(Number(url.searchParams.get("page"))) || 1));

  const path = q ? "search" : "trending";
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(limit)
  });
  if (q) params.set("q", q);

  const upstream = `https://api.klipy.com/api/v1/${encodeURIComponent(apiKey)}/${kind}/${path}?${params.toString()}`;

  try {
    const res = await fetch(upstream, {
      headers: { Accept: "application/json" },
      redirect: "error",
      // small cache window so repeated taps don't all hit Klipy
      next: { revalidate: 30 }
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      return NextResponse.json(
        { error: "Media search failed" },
        { status: 502 }
      );
    }
    return NextResponse.json(await res.json(), {
      headers: { "Cache-Control": "private, max-age=20" }
    });
  } catch {
    return NextResponse.json({ error: "Media search failed" }, { status: 502 });
  }
}
