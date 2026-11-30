"use client";

import * as React from "react";

import { Time04 } from "@/assets/icons";
import { GRACE_MS, sessionClock, type SessionPhase } from "@/lib/live-room";
import { getSessionEntry } from "@/lib/live-sessions";
import { cn } from "@/lib/utils";
import { playCue } from "./room-sounds";

/**
 * Whether the session is running, in its last five minutes' grace, or over.
 * Only changes at those two moments, so whatever reads it doesn't redraw every second.
 */
export function useSessionPhase(endsAt: number): SessionPhase {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const schedule = () => {
        const { left } = sessionClock(endsAt, Date.now());
        if (!Number.isFinite(left) || left <= 0) return;
        // A timer can't wait longer than about 24 days.
        timer = setTimeout(() => {
          onChange();
          schedule();
        }, Math.min(left + 50, 2 ** 31 - 1));
      };
      // A phone pauses timers in the background, so look again when it's back.
      const visible = () => {
        clearTimeout(timer);
        onChange();
        schedule();
      };
      schedule();
      document.addEventListener("visibilitychange", visible);
      return () => {
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", visible);
      };
    },
    [endsAt],
  );
  return React.useSyncExternalStore(subscribe, () => sessionClock(endsAt, Date.now()).phase, () => "running");
}

/**
 * Once the room should have closed, checks the backend has ended the session
 * and calls `onTimeUp`. If it's still open a minute on, it's running over.
 */
export function useRoomClosing(sessionId: string, over: boolean, onTimeUp: () => void) {
  const [lingering, setLingering] = React.useState(false);
  const timeUp = React.useRef(onTimeUp);
  React.useEffect(() => {
    timeUp.current = onTimeUp;
  }, [onTimeUp]);

  React.useEffect(() => {
    if (!over) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    const since = Date.now();
    const check = () =>
      getSessionEntry(sessionId)
        .then((entry) => {
          if (!cancelled && entry.join.blockedReason === "ENDED") timeUp.current();
        })
        .catch(() => {})
        .finally(() => {
          if (cancelled) return;
          tries += 1;
          if (Date.now() - since >= 60_000) setLingering(true);
          timer = setTimeout(check, tries < 3 ? 5_000 : 30_000);
        });
    // The backend closing the room usually lands first.
    timer = setTimeout(check, 3_000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [over, sessionId]);

  return over && lingering;
}

const subscribeToSeconds = (onChange: () => void) => {
  const timer = setInterval(onChange, 250);
  return () => clearInterval(timer);
};
const currentSecond = () => Math.floor(Date.now() / 1_000) * 1_000;

const URGENT_MS = 60_000;
const COLLAPSE_MS = 3_000;

const phoneQuery = "(max-width: 639px)";
const phone = {
  subscribe(onChange: () => void) {
    if (typeof window.matchMedia !== "function") return () => {};
    const query = window.matchMedia(phoneQuery);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  },
  get: () => typeof window.matchMedia === "function" && window.matchMedia(phoneQuery).matches,
};
const RING = 2 * Math.PI * 16;

const minutesAndSeconds = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/** What a screen reader hears, once per step rather than every second. */
const spoken = (left: number) =>
  left > URGENT_MS
    ? "The scheduled time is up. The room closes for everyone in 5 minutes."
    : left > 10_000
      ? "The room closes in 1 minute."
      : "The room closes in 10 seconds.";

/**
 * The five minutes between a session's scheduled end and the room closing,
 * for everyone in the call. Goes red for the last minute; once it runs out it
 * waits for the backend to close the room.
 */
export function SessionCountdown({ endsAt, lingering }: { endsAt: number; lingering: boolean }) {
  // Only ever drawn in a connected call, never on the server.
  const now = React.useSyncExternalStore(subscribeToSeconds, currentSecond, currentSecond);
  const { phase, left } = sessionClock(endsAt, now);
  const urgent = phase === "over" || left <= URGENT_MS;
  const step = left > URGENT_MS ? "start" : "minute";

  // A chime when time's up, and again for the last minute. Joining part way through stays quiet.
  const lastStep = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (phase !== "grace") return;
    const previous = lastStep.current;
    lastStep.current = step;
    if (previous === step) return;
    if (previous === null ? step === "start" && left > GRACE_MS - 5_000 : step === "minute") playCue("time");
  }, [phase, step, left]);

  const closing = phase === "over";

  // On a phone it shows in full, then shrinks to its ring so it doesn't cover the call.
  // A tap opens it again, and so does each new step.
  const compact = React.useSyncExternalStore(phone.subscribe, phone.get, () => false);
  const stage = closing ? (lingering ? "over" : "closing") : step;
  const [shown, setShown] = React.useState({ stage, open: true });
  if (shown.stage !== stage) setShown({ stage, open: true });
  React.useEffect(() => {
    if (!compact || !shown.open) return;
    const timer = setTimeout(() => setShown((current) => ({ ...current, open: false })), COLLAPSE_MS);
    return () => clearTimeout(timer);
  }, [compact, shown]);
  const collapsed = compact && !shown.open;

  if (phase === "running") return null;

  const overBy = Math.max(0, now - endsAt - GRACE_MS);
  const Pill = compact ? "button" : "div";

  return (
    <Pill
      {...(compact && {
        type: "button" as const,
        "aria-expanded": !collapsed,
        "aria-label": collapsed ? "Show time left" : "Hide time left",
        onClick: () => setShown((current) => ({ ...current, open: !current.open })),
      })}
      className={cn(
        "flex items-center rounded-full border py-1.5 pl-1.5 font-work text-white shadow-[0_12px_40px_-8px_rgb(0_0_0/0.6)] backdrop-blur-md transition-[background-color,border-color,padding] duration-500 ease-out motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-6 motion-safe:zoom-in-90 motion-safe:duration-500",
        collapsed ? "pr-1.5" : "pr-5",
        compact && "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        urgent ? "border-room-danger/40 bg-[#3a1f1d]/90" : "border-white/10 bg-room-popover/90",
      )}
    >
      <span className="relative flex size-10 shrink-0 items-center justify-center">
        {urgent && !closing && (
          <span aria-hidden className="absolute inset-0 rounded-full bg-room-danger/30 motion-safe:animate-ping" />
        )}
        <svg aria-hidden viewBox="0 0 40 40" className="absolute inset-0 -rotate-90">
          <circle cx="20" cy="20" r="16" fill="none" strokeWidth="3" className="stroke-white/10" />
          <circle
            cx="20"
            cy="20"
            r="16"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={RING}
            strokeDashoffset={RING * (1 - left / GRACE_MS)}
            className={cn(
              "transition-[stroke-dashoffset,stroke] duration-1000 ease-linear",
              urgent ? "stroke-room-danger" : "stroke-room-active",
            )}
          />
        </svg>
        {closing ? (
          <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-room-text border-t-transparent" />
        ) : (
          <Time04 className={cn("size-4 transition-colors duration-700", urgent ? "text-room-danger" : "text-room-active")} />
        )}
      </span>

      <span
        aria-hidden={collapsed}
        className={cn(
          "grid transition-[grid-template-columns,opacity,margin] duration-500 ease-out",
          collapsed ? "ml-0 grid-cols-[0fr] opacity-0" : "ml-3 grid-cols-[1fr] opacity-100",
        )}
      >
        <span className="flex min-w-0 flex-col overflow-hidden text-left whitespace-nowrap">
          <span className="text-xs/4 text-room-text-muted">
            {closing ? "Time's up" : "Scheduled time is up"}
          </span>
          {closing ? (
            <span className="text-sm/5 font-semibold">
              {lingering ? (
                <>
                  Running over by <span className="tabular-nums">{minutesAndSeconds(overBy)}</span>
                </>
              ) : (
                "Closing the room…"
              )}
            </span>
          ) : (
            <span className="flex items-baseline gap-1.5 text-sm/5 font-semibold">
              Room closes in
              <Digits value={minutesAndSeconds(left)} className={urgent ? "text-room-danger" : "text-white"} />
            </span>
          )}
        </span>
      </span>

      <span role="status" className="sr-only">
        {closing ? "Time's up. Closing the room." : spoken(left)}
      </span>
    </Pill>
  );
}

/** Each digit rolls in as it changes. */
function Digits({ value, className }: { value: string; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex text-base/5 font-bold tabular-nums transition-colors duration-700", className)}>
      {[...value].map((char, index) => (
        <span
          key={`${value.length - index}-${char}`}
          className="inline-block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300"
        >
          {char}
        </span>
      ))}
    </span>
  );
}
