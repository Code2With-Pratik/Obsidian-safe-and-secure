"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { ACCENTS, useSettingsStore } from "@/store/use-settings-store";
import { RTL_LANGS, useLanguage } from "@/lib/i18n";

/**
 * Applies live appearance settings to the document:
 *  - accent  → rewrites the `--primary` / `--ring` HSL tokens app-wide
 *  - glass   → sets `--glass-scale` (consumed by the .glass* blur calc())
 *  - reduce-motion → toggles a `.reduce-motion` class
 */
export function SettingsEffects() {
  const { resolvedTheme } = useTheme();
  const accent = useSettingsStore((s) => s.accent);
  const font = useSettingsStore((s) => s.font);
  const glass = useSettingsStore((s) => s.glass);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const language = useLanguage();

  // Accent → CSS variables.
  React.useEffect(() => {
    const found = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0];
    const root = document.documentElement;
    const isDark =
      resolvedTheme === "dark" ||
      (!resolvedTheme && root.classList.contains("dark"));
    const hsl = isDark ? found.darkHsl ?? found.hsl : found.hsl;
    const foregroundHsl = isDark
      ? found.darkForegroundHsl
      : found.lightForegroundHsl;
    root.style.setProperty("--primary", hsl);
    root.style.setProperty("--ring", hsl);
    if (foregroundHsl) {
      root.style.setProperty("--primary-foreground", foregroundHsl);
    } else {
      root.style.removeProperty("--primary-foreground");
    }
  }, [accent, resolvedTheme]);

  // Font → repoints the document at the selected self-hosted font.
  React.useEffect(() => {
    const root = document.documentElement;
    if (!font || font === "arima") {
      root.style.removeProperty("--font-sans");
    } else {
      const fontVariable = font === "default" ? "--font-inter" : `--font-${font}`;
      root.style.setProperty("--font-sans", `var(${fontVariable}, system-ui)`);
    }
  }, [font]);

  // Glass intensity → scale factor. 80 (the default) maps to 1.0; 0 removes
  // the blur entirely, 100 pushes it a touch further.
  React.useEffect(() => {
    const scale = glass / 80;
    document.documentElement.style.setProperty("--glass-scale", String(scale));
  }, [glass]);

  // Reduce motion → CSS class (kills CSS animations/transitions).
  React.useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", reduceMotion);
  }, [reduceMotion]);

  // Language → document lang + text direction (RTL for Arabic).
  React.useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = RTL_LANGS.has(language) ? "rtl" : "ltr";
  }, [language]);

  return null;
}
