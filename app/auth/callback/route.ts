import { NextResponse } from "next/server";
import { type EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/site-config";

const callbackDestinations = new Set(["/chats", "/username", "/reset-password"]);
const callbackOtpTypes = new Set(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

/**
 * /auth/callback — destination of every Supabase OAuth redirect
 * and email magic/recovery link.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);

  const code = url.searchParams.get("code");
  const token_hash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const next = url.searchParams.get("next");
  const destination = new URL(next && callbackDestinations.has(next) ? next : "/chats", SITE_URL);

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

  if (!code && !(token_hash && type && callbackOtpTypes.has(type))) {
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

  if (token_hash && type && callbackOtpTypes.has(type)) {
    const { error } = await supabase.auth.verifyOtp({
      type: type as EmailOtpType,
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
