"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { useSettingsStore } from "@/store/use-settings-store";

export function MotionPreferences({ children }: { children: ReactNode }) {
  const reduceMotion = useSettingsStore((state) => state.reduceMotion);
  return <MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>{children}</MotionConfig>;
}
