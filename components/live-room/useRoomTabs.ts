"use client";

import * as React from "react";

type Message = { type: "ping" | "here" | "gone" | "take" | "nudge"; tab: string };

const channelName = (sessionId: string) => `rise-live-room:${sessionId}`;

/** Says something to this session's other tabs. */
function say(sessionId: string, message: Message) {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(channelName(sessionId));
  channel.postMessage(message);
  channel.close();
}

let flashing = false;

/** Flashes the tab's title so it's easy to spot among the others. */
function flashTitle() {
  if (flashing) return;
  flashing = true;
  const original = document.title;
  let ticks = 0;
  const timer = setInterval(() => {
    ticks += 1;
    const done = ticks >= 12 || (ticks > 1 && document.visibilityState === "visible");
    document.title = !done && ticks % 2 ? "👋 Your call is here" : original;
    if (done) {
      clearInterval(timer);
      flashing = false;
    }
  }, 800);
  window.focus();
}

/**
 * One call per session in this browser. The tab in the call answers the
 * others, so a second tab can offer to move the call over instead of quietly
 * knocking the first one out. Another device is LiveKit's to notice.
 */
export function useRoomTabs(sessionId: string, inRoom: boolean, onTakenOver: () => void) {
  const [tab] = React.useState(() => Math.random().toString(36).slice(2));
  // `null` until the other tabs have had a moment to answer.
  const [elsewhere, setElsewhere] = React.useState<boolean | null>(null);
  const inRoomNow = React.useRef(inRoom);
  const takenOver = React.useRef(onTakenOver);
  React.useEffect(() => {
    inRoomNow.current = inRoom;
    takenOver.current = onTakenOver;
  });

  React.useEffect(() => {
    const settle = setTimeout(() => setElsewhere((known) => known ?? false), 400);
    if (typeof BroadcastChannel === "undefined") return () => clearTimeout(settle);
    const channel = new BroadcastChannel(channelName(sessionId));
    channel.onmessage = ({ data }: MessageEvent<Message>) => {
      if (data.tab === tab) return;
      if (data.type === "ping" && inRoomNow.current) say(sessionId, { type: "here", tab });
      else if (data.type === "here") setElsewhere(true);
      else if (data.type === "gone") setElsewhere(false);
      else if (data.type === "take" && inRoomNow.current) takenOver.current();
      else if (data.type === "nudge" && inRoomNow.current) flashTitle();
    };
    say(sessionId, { type: "ping", tab });
    return () => {
      clearTimeout(settle);
      channel.close();
    };
  }, [sessionId, tab]);

  // Lets the other tabs know when this one goes in or out of the call.
  React.useEffect(() => {
    if (!inRoom) return;
    say(sessionId, { type: "here", tab });
    const gone = () => say(sessionId, { type: "gone", tab });
    window.addEventListener("pagehide", gone);
    return () => {
      window.removeEventListener("pagehide", gone);
      gone();
    };
  }, [inRoom, sessionId, tab]);

  const take = React.useCallback(() => {
    say(sessionId, { type: "take", tab });
    setElsewhere(false);
  }, [sessionId, tab]);
  const nudge = React.useCallback(() => say(sessionId, { type: "nudge", tab }), [sessionId, tab]);

  return { checking: elsewhere === null, elsewhere: elsewhere === true, take, nudge };
}
