import * as React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { MotionPreferences } from "@/providers/motion-preferences";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <MotionPreferences><AppShell>{children}</AppShell></MotionPreferences>;
}
