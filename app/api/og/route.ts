/**
 * Open Graph scraper.
 *   GET /api/og?url=https://example.com
 *   →  { title, description, image, siteName, host, url }
 *
 * Runs server-side so cross-origin OG/Twitter meta can be fetched without
 * CORS issues. Tiny regex-based parser — no HTML parser dependency.
 */
import { NextResponse } from "next/server";
import { getPublicHttp } from "@/lib/public-http";
import { createClient } from "@/lib/supabase/server";
import { checkProviderQuota } from "@/lib/provider-quota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OgPayload {
  url: string;
  host: string;
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
}

/** Walk every <meta> tag in the document, parse its attributes into a map
 *  keyed by property/name lowercase. Tolerant of attribute order, quote
 *  style, single vs double quotes, newlines, and self-closing slashes. */
function parseMetaTags(html: string): Map<string, string> {
  const out = new Map<string, string>();
  const metaTag = /<meta\b([^>]*?)\/?>/gi;
  const attrPattern = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;

  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = metaTag.exec(html)) !== null) {
    const attrs: Record<string, string> = {};
    attrPattern.lastIndex = 0;
    let am: RegExpExecArray | null;
    while ((am = attrPattern.exec(tagMatch[1])) !== null) {
      const name = am[1].toLowerCase();
      const value = am[2] ?? am[3] ?? am[4] ?? "";
      attrs[name] = value;
    }
    const key = (attrs.property || attrs.name || attrs.itemprop)?.toLowerCase();
    const content = attrs.content;
    if (key && content && !out.has(key)) {
      out.set(key, decodeEntities(content));
    }
  }
  return out;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function absolutize(maybeRelative: string, base: string): string | undefined {
  try {
    const result = new URL(maybeRelative, base);
    return ["https:", "http:"].includes(result.protocol) ? result.toString() : undefined;
  } catch {
    return undefined;
  }
}

export async function GET(req: Request) {
  const target = new URL(req.url).searchParams.get("url");
  if (!target || target.length > 2048 || !URL.canParse(target)) {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const limited = await checkProviderQuota(supabase, "link-preview");
  if (limited) return limited;

  const urlObj = new URL(target);
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(8000)]);
  try {
    let currentUrl = urlObj;
    let html: string | undefined;
    for (let hop = 0; hop < 5; hop++) {
      const response = await getPublicHttp(currentUrl, signal);
      const status = response.statusCode ?? 502;
      if (status >= 300 && status < 400 && response.headers.location) {
        response.destroy();
        currentUrl = new URL(response.headers.location, currentUrl);
        continue;
      }
      const contentType = response.headers["content-type"]?.split(";")[0].trim();
      if (status !== 200 || !["text/html", "application/xhtml+xml"].includes(contentType ?? "")) {
        response.destroy();
        break;
      }
      const decoder = new TextDecoder();
      let remaining = 512 * 1024;
      html = "";
      for await (const value of response) {
        const chunk = Buffer.from(value);
        html += decoder.decode(chunk.subarray(0, remaining), { stream: true });
        remaining -= chunk.length;
        if (remaining <= 0) break;
      }
      html += decoder.decode();
      break;
    }
    if (html === undefined) return NextResponse.json({ error: "Preview unavailable" }, { status: 502 });

    const meta = parseMetaTags(html);

    const title =
      meta.get("og:title") ??
      meta.get("twitter:title") ??
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();

    const description =
      meta.get("og:description") ??
      meta.get("twitter:description") ??
      meta.get("description");

    const rawImage =
      meta.get("og:image") ??
      meta.get("og:image:url") ??
      meta.get("og:image:secure_url") ??
      meta.get("twitter:image") ??
      meta.get("twitter:image:src");

    const image = rawImage ? absolutize(rawImage, currentUrl.toString()) : undefined;

    const siteName =
      meta.get("og:site_name") ??
      meta.get("application-name") ??
      meta.get("apple-mobile-web-app-title");

    const payload: OgPayload = {
      url: urlObj.toString(),
      host: urlObj.host,
      title: title ? decodeEntities(title) : undefined,
      description: description ? decodeEntities(description) : undefined,
      image,
      siteName
    };

    return NextResponse.json(payload, {
      headers: { "Cache-Control": "private, max-age=900" }
    });
  } catch {
    return NextResponse.json({ error: "fetch failed" }, { status: 502 });
  }
}
