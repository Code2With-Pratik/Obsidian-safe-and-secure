"use client";

import AuthListener from "@/components/auth-listener";
import { AIAssistant } from "@/components/ai-assistant";
import { CommandPalette } from "@/components/command-palette";
import { StoryLayer } from "@/components/stories/story-layer";
import { IncomingCallModal } from "@/features/calls/incoming-call-modal";
import { MotionPreferences } from "./motion-preferences";

export default function SessionFeatures() {
  return (
    <MotionPreferences>
      <AuthListener />
      <CommandPalette />
      <AIAssistant />
      <StoryLayer />
      <IncomingCallModal />
    </MotionPreferences>
  );
}
