"use client";

import * as React from "react";
import { LanguageThemeSwitcher } from "@/components/language-theme-switcher";
import { MotionPreferences } from "@/providers/motion-preferences";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <MotionPreferences>
      <div className="relative min-h-dvh overflow-hidden bg-background">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-background" />
        <LanguageThemeSwitcher />
        {children}
      </div>
    </MotionPreferences>
  );
}
