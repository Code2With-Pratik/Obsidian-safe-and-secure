"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { ThemeProvider } from "./theme-provider";
import { SettingsEffects } from "@/components/settings-effects";
import { Toaster } from "@/components/ui/toaster";
import { LanguageProvider } from "@/lib/i18n";
import type { SupportedLanguage } from "@/lib/languages";
import type { TranslationDictionary } from "@/lib/translations";

const SessionFeatures = dynamic(() => import("./session-features"), { ssr: false });

export function AppProviders({
  children,
  nonce,
  initialLanguage,
  initialDictionary,
  hasSessionCookie
}: {
  children: React.ReactNode;
  nonce?: string;
  initialLanguage: SupportedLanguage | null;
  initialDictionary: TranslationDictionary | null;
  hasSessionCookie: boolean;
}) {
  const verifyingAuthenticator = usePathname() === "/2fa";
  const canStartSessionFeatures = hasSessionCookie && !verifyingAuthenticator;
  // Keep the listener past sign-out so it can clean up realtime subscriptions.
  const [startedSessionFeatures, setStartedSessionFeatures] = React.useState(canStartSessionFeatures);
  React.useEffect(() => {
    if (canStartSessionFeatures) setStartedSessionFeatures(true);
  }, [canStartSessionFeatures]);

  return (
    <LanguageProvider initialLanguage={initialLanguage} initialDictionary={initialDictionary}>
      <ThemeProvider nonce={nonce}>
        <SettingsEffects />
        <Toaster>
          {children}
          {!verifyingAuthenticator && (hasSessionCookie || startedSessionFeatures) && <SessionFeatures />}
        </Toaster>
      </ThemeProvider>
    </LanguageProvider>
  );
}
