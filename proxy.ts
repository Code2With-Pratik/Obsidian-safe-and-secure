import { randomBytes } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import {
  markdownForPath,
  markdownNotFound,
  prefersMarkdown
} from "@/lib/agent-content";
import { updateSession } from "@/lib/supabase/middleware";
import { SITE_URL } from "@/lib/site-config";

const KNOWN_ROUTE_PREFIXES = [
  "/2fa",
  "/api",
  "/auth",
  "/calls",
  "/chats",
  "/discover",
  "/files",
  "/ghost-rooms",
  "/login",
  "/onboarding",
  "/profile",
  "/recover",
  "/register",
  "/reset-password",
  "/settings",
  "/stories",
  "/terms",
  "/username",
  "/whiteboard"
];

function addVaryAccept(response: Response) {
  const vary = response.headers.get("Vary");
  const values = vary
    ? vary.split(",").map((value) => value.trim()).filter(Boolean)
    : [];

  if (!values.some((value) => value.toLowerCase() === "accept")) {
    values.push("Accept");
    response.headers.set("Vary", values.join(", "));
  }

  return response;
}

function markdownResponse(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Language": "en",
      "Cache-Control": status === 200 ? "public, max-age=300" : "no-store",
      "X-Content-Type-Options": "nosniff",
      Vary: "Accept"
    }
  });
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isApi = pathname === "/api" || pathname.startsWith("/api/");
  if (isApi && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const source = request.headers.get("origin");
    if (request.headers.get("sec-fetch-site") === "cross-site" ||
        (source && source !== request.nextUrl.origin && source !== SITE_URL)) {
      return NextResponse.json({ error: "Cross-origin request denied" }, {
        status: 403, headers: { "Cache-Control": "private, no-store" }
      });
    }
    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (request.method !== "DELETE" && contentType !== "application/json") {
      return NextResponse.json({ error: "Expected application/json" }, { status: 415 });
    }
  }

  if (prefersMarkdown(request.headers.get("Accept"))) {
    const markdown = markdownForPath(pathname);
    if (markdown) return markdownResponse(markdown);

    const isKnownRoute = KNOWN_ROUTE_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
    if (!isKnownRoute) return markdownResponse(markdownNotFound(pathname), 404);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-script-nonce");
  const isPage = !/^\/(?:api|auth)(?:\/|$)/.test(pathname);
  const nonce = isPage && process.env.NODE_ENV === "production"
    ? randomBytes(18).toString("base64")
    : null;
  const scriptPolicy = nonce ? `script-src 'nonce-${nonce}' 'strict-dynamic' 'self'; script-src-attr 'none'` : null;
  if (nonce && scriptPolicy) {
    requestHeaders.set("x-script-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", scriptPolicy);
  }

  const response = await updateSession(request, requestHeaders);
  if (scriptPolicy) {
    const policy = response.headers.get("Content-Security-Policy");
    response.headers.set("Content-Security-Policy", policy ? `${policy}; ${scriptPolicy}` : scriptPolicy);
  }
  return addVaryAccept(response);
}

export const config = {
  matcher: [
    "/api/:path*",
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest|mp3)$).*)"
  ]
};

