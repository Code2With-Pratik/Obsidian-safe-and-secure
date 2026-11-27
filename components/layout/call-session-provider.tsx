"use client";

import * as React from "react";
import { LiveKitRoom } from "@livekit/components-react";
import "@livekit/components-styles";
import { useUIStore } from "@/store/use-ui-store";
import { useCallStore } from "@/store/use-call-store";

const CallConnectionError = React.createContext(false);
export const useCallConnectionError = () => React.useContext(CallConnectionError);

/**
 * Hoists the `<LiveKitRoom>` connection into the AppShell so the call
 * survives client-side navigation. Without this, navigating away from
 * `/calls/active` (e.g. via the Minimize button) unmounts the room and
 * tears down the LiveKit session — audio drops, video stops, peers see
 * you leave.
 *
 * With this provider:
 *   • The LiveKit connection is mounted once when `activeCall` becomes
 *     truthy and stays mounted until the call truly ends.
 *   • The `/calls/active` page renders its stage + controls AS CHILDREN
 *     of this provider's room, so its `useLocalParticipant` /
 *     `useRoomContext` hooks still work.
 *   • The FloatingMiniCall dock on other routes can also reach into the
 *     same room for live mic / camera state.
 */
export function CallSessionProvider({
  children
}: {
  children: React.ReactNode;
}) {
  const activeCall = useUIStore((s) => s.activeCall);
  const outgoing = useCallStore((s) => s.outgoing);

  const roomName = activeCall && outgoing?.roomName;
  const [connection, setConnection] = React.useState<{ room: string; token: string; url: string } | null>(null);
  const [failedRoom, setFailedRoom] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!roomName) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/livekit/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roomName }),
          signal: controller.signal
        });
        if (!response.ok) throw new Error("Call unavailable");
        const { token, url } = await response.json() as { token: string; url: string };
        if (!controller.signal.aborted) setConnection({ room: roomName, token, url });
      } catch {
        if (!controller.signal.aborted) setFailedRoom(roomName);
      }
    })();
    return () => controller.abort();
  }, [roomName]);

  const failed = !!activeCall && (!roomName || failedRoom === roomName);
  if (!roomName || connection?.room !== roomName || failed) {
    return <CallConnectionError.Provider value={failed}>{children}</CallConnectionError.Provider>;
  }

  return (
    <LiveKitRoom
      token={connection.token}
      serverUrl={connection.url}
      connect
      audio
      video={activeCall?.video !== false}
      onError={() => setFailedRoom(roomName)}
      className="contents"
      data-lk-theme="default"
    >
      {children}
    </LiveKitRoom>
  );
}
