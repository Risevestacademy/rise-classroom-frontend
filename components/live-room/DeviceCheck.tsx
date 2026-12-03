"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { PreJoinScreen, saveChoices } from "./PreJoinScreen";

/** The device check inside the app; joining opens the full-screen room. */
export function DeviceCheck({
  sessionId,
  title,
  when,
  starts,
  userName,
  userKey,
}: {
  sessionId: string;
  title: string;
  when: string;
  /** The host starts the session by going in. */
  starts: boolean;
  userName: string;
  userKey: string;
}) {
  const router = useRouter();
  // Shows "Joining…" straight away, while the room page loads.
  const [joining, startJoining] = React.useTransition();

  return (
    <PreJoinScreen
      title={title}
      when={when}
      userName={userName}
      userKey={userKey}
      joining={joining}
      starts={starts}
      onJoin={(choices) => {
        saveChoices(choices);
        startJoining(() => router.push(`/live/${sessionId}?ready=1`));
      }}
    />
  );
}
