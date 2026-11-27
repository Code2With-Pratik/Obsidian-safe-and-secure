import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseSessionCookie } from "./session-cookie";

const protectedPaths = [
  "/calls", "/chats", "/discover", "/files", "/ghost-rooms", "/profile", "/settings", "/whiteboard"
];

function matchesPath(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export async function updateSession(request: NextRequest, requestHeaders: Headers) {
  const pathname = request.nextUrl.pathname;
  const isProtected = protectedPaths.some((prefix) => matchesPath(pathname, prefix));
  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    const redirect = NextResponse.redirect(url);
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  };

  if (!hasSupabaseSessionCookie(request.cookies)) {
    if (pathname === "/2fa") return redirectTo("/login");
    return isProtected ? redirectTo("/") : NextResponse.next({ request: { headers: requestHeaders } });
  }

  let response = NextResponse.next({ request: { headers: requestHeaders } });
  let refreshHeaders: Record<string, string> = {};
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookies, headers) {
          cookies.forEach(({ name, value }) => request.cookies.set(name, value));
          requestHeaders.set("cookie", request.headers.get("cookie") ?? "");
          response = NextResponse.next({ request: { headers: requestHeaders } });
          cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          refreshHeaders = headers;
        }
      }
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  const isAuthPage = pathname === "/" || pathname === "/login" || pathname === "/register";
  const isApi = matchesPath(pathname, "/api");
  let alternate: NextResponse | undefined;

  if (!user && (isProtected || pathname === "/2fa")) {
    alternate = redirectTo(pathname === "/2fa" ? "/login" : "/");
  } else if (user && (isProtected || isAuthPage || isApi)) {
    const hasAuthenticator = user.factors?.some((factor) =>
      factor.factor_type === "totp" && factor.status === "verified"
    );
    const needsAuthenticator = hasAuthenticator && (await supabase.auth.getClaims()).data?.claims.aal !== "aal2";
    if (needsAuthenticator) {
      alternate = isApi
        ? NextResponse.json({ error: "Authenticator verification required" }, { status: 403 })
        : redirectTo("/2fa");
    } else if (isAuthPage) {
      alternate = redirectTo("/chats");
    }
  }

  if (alternate) response.cookies.getAll().forEach((cookie) => alternate.cookies.set(cookie));

  const result = alternate ?? response;
  result.headers.set("Cache-Control", "private, no-store");
  Object.entries(refreshHeaders).forEach(([name, value]) => result.headers.set(name, value));
  return result;
}
