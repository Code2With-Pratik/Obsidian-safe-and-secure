import { NextResponse } from "next/server";
import { type EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/site-config";

/**
 * /auth/callback — destination of every Supabase OAuth redirect
 * and email magic/recovery link.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);

  const code = url.searchParams.get("code");
  const token_hash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = url.searchParams.get("next");
  const destination = new URL("/chats", SITE_URL);
  const candidate = next?.startsWith("/") && URL.canParse(next, SITE_URL)
    ? new URL(next, SITE_URL)
    : null;
  if (candidate?.origin === destination.origin) {
    destination.pathname = candidate.pathname;
    destination.search = candidate.search;
    destination.hash = candidate.hash;
  }

  const providerError =
    url.searchParams.get("error_description") ??
    url.searchParams.get("error");

  if (providerError) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent("Unable to sign in with this provider")}`,
        SITE_URL
      )
    );
  }

  if (!code && !(token_hash && type)) {
    return NextResponse.redirect(new URL("/login?error=Invalid+or+missing+recovery+token", SITE_URL));
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(destination);
    }

    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent("This sign-in link is invalid or expired")}`,
        SITE_URL
      )
    );
  }

  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });

    if (!error) {
      return NextResponse.redirect(destination);
    }

    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent("This confirmation link is invalid or expired")}`,
        SITE_URL
      )
    );
  }

  return NextResponse.redirect(
    new URL(
      `/login?error=${encodeURIComponent(
        "Invalid or missing recovery token"
      )}`,
      SITE_URL
    )
  );
}
