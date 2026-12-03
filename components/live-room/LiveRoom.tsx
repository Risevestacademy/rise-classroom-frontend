"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LiveKitRoom, useLocalParticipant, useRoomContext } from "@livekit/components-react";
import { DisconnectReason } from "livekit-client";

import {
  AlertCircle,
  Calendar03,
  Cancel01,
  CallEnd,
  CheckmarkCircle03,
  Exchange01,
  SquareLockPassword,
  Time04,
  UserRemove01,
  WifiOff01,
} from "@/assets/icons";
import { ApiError } from "@/lib/api";
import {
  clockSkew,
  fetchJoinCredentials,
  GRACE_MS,
  sessionClock,
  type JoinBlock,
  type JoinCredentials,
  type SessionPhase,
} from "@/lib/live-room";
import { getSessionEntry, roomAccess, startLiveSession, type RoomAccess } from "@/lib/live-sessions";
import { cn } from "@/lib/utils";
import { PreJoinScreen, readSavedChoices, type DeviceChoices } from "./PreJoinScreen";
import { RoomStage, Spinner } from "./RoomStage";
import { roomButton, RoomStatus } from "./RoomStatus";
import { useSessionPhase } from "./SessionCountdown";
import { useRoomTabs } from "./useRoomTabs";

type Ending =
  | "left"
  | "you_ended"
  | "host_ended"
  /** The backend closed the room five minutes after the scheduled end. */
  | "time_up"
  | "removed"
  /** They opened the call in another tab of this browser. */
  | "moved"
  /** Their account joined from another device or browser. */
  | "elsewhere"
  | "connection_lost";

type Ended = {
  name: "ended";
  ending: Ending;
  /** When it ended. */
  at: number;
  /** How long they were in the call, if they got in. */
  stayed: number | null;
};

type Stage =
  | { name: "prejoin"; joining: boolean }
  | { name: "connecting" }
  | { name: "room"; credentials: JoinCredentials; access: RoomAccess; choices: DeviceChoices; tries: number }
  /** Dropped without leaving, e.g. the phone paused the page; rejoins once it's back on screen. */
  | { name: "reconnecting"; access: RoomAccess; choices: DeviceChoices; tries: number }
  | Ended
  | { name: "error"; message: string };

const endingFor = (reason?: DisconnectReason): Ending => {
  switch (reason) {
    case DisconnectReason.CLIENT_INITIATED:
      return "left";
    case DisconnectReason.ROOM_DELETED:
    case DisconnectReason.ROOM_CLOSED:
      return "host_ended";
    case DisconnectReason.PARTICIPANT_REMOVED:
      return "removed";
    case DisconnectReason.DUPLICATE_IDENTITY:
      return "elsewhere";
    default:
      return "connection_lost";
  }
};

/**
 * The backend closing the room once time's up looks just like a host closing
 * it, so the clock tells them apart. (A host pressing End tells everyone over
 * the data channel instead.) A drop after the room should have closed is the
 * end too.
 */
const onTheClock = (ending: Ending, endsAt: number): Ending => {
  const { phase } = sessionClock(endsAt, Date.now());
  if (phase === "running") return ending;
  if (ending === "host_ended") return "time_up";
  return phase === "over" && (ending === "left" || ending === "connection_lost") ? "time_up" : ending;
};

const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** Rejoin attempts in a row before giving up and offering the Rejoin button. */
const MAX_TRIES = 3;

type Media = Pick<DeviceChoices, "audioEnabled" | "videoEnabled">;

/** A live session from the door to the exit: who can join, the device check, the call, and how it ended. */
export function LiveRoom({
  sessionId,
  title,
  when,
  endsAt,
  serverNow,
  block: blockedBy,
  starts = false,
  access,
  autoJoin = false,
  userName,
  userKey,
  homeHref,
}: {
  sessionId: string;
  title: string;
  /** "Wed, September 24 9:00 PM" */
  when: string;
  /** The scheduled end, as an ISO time. The room closes five minutes after it. */
  endsAt: string;
  /** The server's clock when the page was made, to catch a device whose clock is wrong. */
  serverNow: number;
  block?: JoinBlock;
  /** The host starts the session for everyone by going in. */
  starts?: boolean;
  /** What the backend lets this person do in the room. */
  access: RoomAccess;
  /** They've already checked their devices, so skip straight to connecting. */
  autoJoin?: boolean;
  userName: string;
  userKey: string;
  /** Where Back goes when the room was opened directly, e.g. from a link. */
  homeHref: string;
}) {
  const router = useRouter();
  const [stage, setStage] = React.useState<Stage>(autoJoin && !blockedBy ? { name: "connecting" } : { name: "prejoin", joining: false });
  const [skew] = React.useState(() => clockSkew(serverNow, Date.now()));
  const end = Date.parse(endsAt) - skew;
  const phase = useSessionPhase(end);
  // Once the room should have closed nobody new goes in, even if the backend is slow to say so.
  const block = blockedBy ?? (phase === "over" && (stage.name === "prejoin" || stage.name === "error") ? "ended" : undefined);
  const endedByMe = React.useRef(false);
  // Set when they press Leave or end the session, so that drop isn't rejoined.
  const leaving = React.useRef(false);
  // Their microphone and camera as they last had them on screen, to rejoin the same way.
  const media = React.useRef<Media | null>(null);
  // When they first got in this time, for "You were here 52 min".
  const joinedAt = React.useRef<number | null>(null);

  const finish = React.useCallback((ending: Ending): Ended => {
    const at = Date.now();
    return { name: "ended", ending, at, stayed: joinedAt.current === null ? null : at - joinedAt.current };
  }, []);

  /** One more failed rejoin: try again, or after a few (or once time's up), say how it ended. */
  const failedTry = React.useCallback(
    ({ access, choices, tries }: { access: RoomAccess; choices: DeviceChoices; tries: number }): Stage =>
      sessionClock(end, Date.now()).phase === "over"
        ? finish("time_up")
        : tries + 1 >= MAX_TRIES
          ? finish("connection_lost")
          : { name: "reconnecting", access, choices, tries: tries + 1 },
    [end, finish],
  );

  const tabs = useRoomTabs(sessionId, stage.name === "room" || stage.name === "reconnecting", () => {
    leaving.current = true;
    setStage(finish("moved"));
  });

  async function connect(choices: DeviceChoices) {
    try {
      const entered = await enter(sessionId, starts, access);
      endedByMe.current = false;
      leaving.current = false;
      media.current = null;
      joinedAt.current = null;
      setStage({ name: "room", ...entered, choices, tries: 0 });
    } catch (error) {
      setStage({ name: "error", message: (error as Error).message });
    }
  }

  // Joins once per visit, after checking this browser isn't already in the
  // call in another tab. The page's props change after the host starts the
  // session (it's live now), and joining again would replace this tab's
  // connection, which LiveKit reports as "joined from somewhere else".
  const autoJoined = React.useRef(false);
  React.useEffect(() => {
    if (!autoJoin || block || autoJoined.current || tabs.checking || tabs.elsewhere) return;
    autoJoined.current = true;
    enter(sessionId, starts, access)
      .then((entered) => setStage({ name: "room", ...entered, choices: readSavedChoices(), tries: 0 }))
      .catch((error: Error) => setStage({ name: "error", message: error.message }));
  }, [autoJoin, block, sessionId, starts, access, tabs.checking, tabs.elsewhere]);

  // Rejoins once the page is on screen and online again, waiting a little longer after each failed try.
  const reconnecting = stage.name === "reconnecting" ? stage : null;
  React.useEffect(() => {
    if (!reconnecting) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const attempt = () => {
      // The room has closed, so there's nothing to get back into.
      if (sessionClock(end, Date.now()).phase === "over") return setStage(finish("time_up"));
      if (timer || document.visibilityState !== "visible" || !navigator.onLine) return;
      timer = setTimeout(async () => {
        try {
          const entered = await enter(sessionId, false, reconnecting.access);
          if (!cancelled) setStage({ name: "room", ...entered, choices: reconnecting.choices, tries: reconnecting.tries + 1 });
        } catch {
          if (!cancelled) setStage(failedTry(reconnecting));
        }
      }, reconnecting.tries * 2000);
    };
    attempt();
    document.addEventListener("visibilitychange", attempt);
    window.addEventListener("online", attempt);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", attempt);
      window.removeEventListener("online", attempt);
    };
  }, [reconnecting, sessionId, end, finish, failedTry]);

  // Always the live sessions lobby: going back in history would land on the device check.
  const back = () => router.push(homeHref);

  function join(choices: DeviceChoices) {
    setStage({ name: "prejoin", joining: true });
    void connect(choices);
  }

  // Coming from the device check page, rejoining skips it with the same devices.
  // Taking the call back from another tab or device closes it there.
  function rejoin({ takeOver = false } = {}) {
    leaving.current = false;
    autoJoined.current = true;
    if (takeOver) tabs.take();
    if (!autoJoin || (!takeOver && tabs.elsewhere)) return setStage({ name: "prejoin", joining: false });
    setStage({ name: "connecting" });
    void connect(readSavedChoices());
  }

  function leave() {
    leaving.current = true;
    setStage(finish("left"));
  }

  const backButton = (
    <button type="button" onClick={back} className={roomButton.secondary}>
      Back to live sessions
    </button>
  );
  const rejoinButton = (label = "Rejoin", takeOver = false) => (
    <button type="button" onClick={() => rejoin({ takeOver })} className={roomButton.primary}>
      {label}
    </button>
  );
  // "9:05 PM"
  const closesAt = timeFormat.format(end + GRACE_MS);

  return (
    // Chat and names are masked from Clarity's session recordings.
    <div
      data-clarity-mask="true"
      className={cn(
        "flex h-dvh min-w-0 flex-1 flex-col overflow-hidden",
        (stage.name === "room" || stage.name === "connecting") && !block && !tabs.elsewhere
          ? "bg-room-canvas text-room-text"
          : "bg-surface-background text-text-primary",
      )}
    >
      {block ? (
        <Blocked block={block} title={title} when={when} actions={backButton} />
      ) : tabs.elsewhere && (stage.name === "prejoin" || stage.name === "connecting") ? (
        <OtherTab
          title={title}
          backButton={backButton}
          joinHereButton={rejoinButton("Join here instead", true)}
          onNudge={tabs.nudge}
        />
      ) : stage.name === "prejoin" ? (
        <PreJoinScreen
          title={title}
          when={when}
          notice={phase === "grace" ? `The scheduled time is up. The room closes at ${closesAt}.` : undefined}
          userName={userName}
          userKey={userKey}
          joining={stage.joining}
          starts={starts}
          onJoin={join}
        />
      ) : stage.name === "connecting" ? (
        <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4">
          <Spinner className="size-8 text-room-active" />
          <p className="text-base text-room-text">Joining live session…</p>
        </div>
      ) : stage.name === "room" ? (
        <LiveKitRoom
          serverUrl={stage.credentials.url}
          token={stage.credentials.token}
          connect
          // The SDK would hang up whenever a phone hides the page; RoomKeeper only does when it closes.
          options={{ adaptiveStream: true, dynacast: true, disconnectOnPageLeave: false }}
          audio={stage.choices.audioEnabled ? { deviceId: stage.choices.audioDeviceId || undefined } : false}
          video={stage.choices.videoEnabled ? { deviceId: stage.choices.videoDeviceId || undefined } : false}
          onConnected={() => {
            joinedAt.current ??= Date.now();
            setStage((current) => (current.name === "room" ? { ...current, tries: 0 } : current));
          }}
          onDisconnected={(reason) => {
            if (leaving.current) return;
            const ending = endedByMe.current ? "you_ended" : onTheClock(endingFor(reason), end);
            // Anything short of a real ending (the room closing, being
            // removed, joining elsewhere) is a drop, so they're brought back.
            if (ending === "left" || ending === "connection_lost") {
              setStage({ name: "reconnecting", access: stage.access, choices: { ...stage.choices, ...media.current }, tries: stage.tries });
            } else setStage(finish(ending));
          }}
          onError={(error) => setStage(stage.tries > 0 ? failedTry(stage) : { name: "error", message: error.message })}
          className="flex min-h-0 flex-1 flex-col"
        >
          <RoomKeeper onMedia={(on) => (media.current = on)} />
          <RoomStage
            sessionId={sessionId}
            title={title}
            endsAt={end}
            clockSkew={skew}
            access={stage.access}
            onLeave={leave}
            onEndedForAll={() => {
              leaving.current = true;
              endedByMe.current = true;
              setStage(finish("you_ended"));
            }}
            onHostEnded={() => {
              leaving.current = true;
              setStage(finish("host_ended"));
            }}
            onTimeUp={() => {
              leaving.current = true;
              setStage(finish("time_up"));
            }}
          />
        </LiveKitRoom>
      ) : stage.name === "reconnecting" ? (
        <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <Spinner className="size-8 text-room-active" />
          <p className="text-base text-room-text">Reconnecting you to {title}…</p>
          <button type="button" onClick={leave} className={roomButton.secondary}>
            Leave
          </button>
        </div>
      ) : stage.name === "ended" ? (
        <EndedScreen
          ended={stage}
          title={title}
          phase={phase}
          closesAt={closesAt}
          backButton={backButton}
          rejoinButton={rejoinButton}
        />
      ) : (
        <RoomStatus
          tone="error"
          icon={<AlertCircle />}
          title="We couldn't connect you"
          actions={
            <>
              {backButton}
              {rejoinButton("Try again")}
            </>
          }
        >
          {stage.message} Check your internet connection and try again.
        </RoomStatus>
      )}
    </div>
  );
}

/**
 * Notes their microphone and camera while the page is on screen (a phone turns
 * the camera off in the background, which shouldn't count), and leaves the
 * call properly when the tab is closed or reloaded.
 */
function RoomKeeper({ onMedia }: { onMedia: (media: Media) => void }) {
  const room = useRoomContext();
  const { isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();

  React.useEffect(() => {
    if (document.visibilityState === "visible") onMedia({ audioEnabled: isMicrophoneEnabled, videoEnabled: isCameraEnabled });
  }, [onMedia, isMicrophoneEnabled, isCameraEnabled]);

  React.useEffect(() => {
    const close = () => void room.disconnect();
    window.addEventListener("beforeunload", close);
    return () => window.removeEventListener("beforeunload", close);
  }, [room]);

  return null;
}

/**
 * Starts the session first when the host is the one going in (already live is
 * fine), then gets a token. Permissions are read again once it's live, since
 * the backend grants none before then.
 */
async function enter(sessionId: string, starts: boolean, access: RoomAccess) {
  if (!starts) return { credentials: await fetchJoinCredentials(sessionId), access };
  await startLiveSession(sessionId).catch((error) => {
    if (!(error instanceof ApiError && error.status === 409)) throw new Error("We couldn't start the session.");
  });
  const [credentials, entry] = await Promise.all([fetchJoinCredentials(sessionId), getSessionEntry(sessionId)]);
  return { credentials, access: roomAccess(entry) };
}

export function Blocked({
  block,
  title,
  when,
  actions,
}: {
  block: JoinBlock;
  title: string;
  when: string;
  actions: React.ReactNode;
}) {
  const screens = {
    too_early: {
      icon: <Calendar03 />,
      tone: "info",
      heading: "This session hasn't started yet",
      body: (
        <>
          <span className="font-semibold text-text-primary">{title}</span> is on {when}. Come back
          when it starts and you&apos;ll be able to join from here.
        </>
      ),
    },
    ended: {
      icon: <CheckmarkCircle03 />,
      tone: "neutral",
      heading: "This session has ended",
      body: (
        <>
          <span className="font-semibold text-text-primary">{title}</span> is over. The recording
          will appear in Live sessions once it&apos;s ready.
        </>
      ),
    },
    cancelled: {
      icon: <Cancel01 />,
      tone: "warning",
      heading: "This session was cancelled",
      body: (
        <>
          <span className="font-semibold text-text-primary">{title}</span> on {when} won&apos;t be
          going ahead. Check your calendar for the next one.
        </>
      ),
    },
    removed: {
      icon: <UserRemove01 />,
      tone: "warning",
      heading: "You were removed from this session",
      body: (
        <>
          The host removed you from <span className="font-semibold text-text-primary">{title}</span>. If
          you think that&apos;s a mistake, contact them or your admin.
        </>
      ),
    },
    not_eligible: {
      icon: <SquareLockPassword />,
      tone: "warning",
      heading: "You're not on the list for this session",
      body: "Only people in this session's cohort or mentorship group can join. If you think that's wrong, contact your admin.",
    },
  } as const;
  const screen = screens[block];

  return (
    <RoomStatus icon={screen.icon} tone={screen.tone} title={screen.heading} actions={actions}>
      {screen.body}
    </RoomStatus>
  );
}

/** "52 min", "1 hr 5 min" */
function stayedFor(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} hr${rest ? ` ${rest} min` : ""}`;
}

/** Shown in a tab that isn't in the call while another tab of this browser is. */
function OtherTab({
  title,
  backButton,
  joinHereButton,
  onNudge,
}: {
  title: string;
  backButton: React.ReactNode;
  joinHereButton: React.ReactNode;
  onNudge: () => void;
}) {
  const [nudged, setNudged] = React.useState(false);

  return (
    <RoomStatus
      icon={<Exchange01 />}
      tone="info"
      title="You're already in this session in another tab"
      actions={
        <>
          {backButton}
          <button
            type="button"
            onClick={() => {
              onNudge();
              setNudged(true);
            }}
            className={roomButton.secondary}
          >
            Show me that tab
          </button>
          {joinHereButton}
        </>
      }
      details={nudged ? <span>Look for the tab flashing 👋 in your browser.</span> : undefined}
    >
      <span className="font-semibold text-text-primary">{title}</span> is open in another tab. Join here and
      we&apos;ll move your call over and close it there, so you don&apos;t hear yourself twice.
    </RoomStatus>
  );
}

function EndedScreen({
  ended,
  title,
  phase,
  closesAt,
  backButton,
  rejoinButton,
}: {
  ended: Ended;
  title: string;
  phase: SessionPhase;
  /** "9:05 PM", when the room closes. */
  closesAt: string;
  backButton: React.ReactNode;
  rejoinButton: (label?: string, takeOver?: boolean) => React.ReactNode;
}) {
  const name = <span className="font-semibold text-text-primary">{title}</span>;
  const stayed = ended.stayed !== null && <span>You were here {stayedFor(ended.stayed)}</span>;
  const facts = (
    <>
      <span>Ended {timeFormat.format(ended.at)}</span>
      {stayed}
    </>
  );
  const recording = "The recording will appear in Live sessions once it's ready.";

  switch (ended.ending) {
    case "left":
      // Once the room has closed there's nothing to rejoin.
      return phase === "over" ? (
        <RoomStatus icon={<CallEnd />} title="You left the session" actions={backButton} details={stayed}>
          {name}&apos;s time is up, so the room has closed. {recording}
        </RoomStatus>
      ) : (
        <RoomStatus icon={<CallEnd />} title="You left the session" actions={<>{backButton}{rejoinButton()}</>} details={stayed}>
          {phase === "grace" ? (
            <>
              {name} is wrapping up. You can rejoin until the room closes at {closesAt}.
            </>
          ) : (
            <>{name} is still going. You can rejoin while it&apos;s live.</>
          )}
        </RoomStatus>
      );
    case "time_up":
      return (
        <RoomStatus icon={<Time04 />} tone="info" title="Time's up" actions={backButton} details={facts}>
          {name} reached the end of its scheduled time, so the room closed for everyone. Thanks for
          joining. {recording}
        </RoomStatus>
      );
    case "you_ended":
      return (
        <RoomStatus icon={<CheckmarkCircle03 />} tone="info" title="You ended the session for everyone" actions={backButton} details={facts}>
          Everyone has left {name}. The recording and attendance will appear in Live sessions once
          they&apos;re ready.
        </RoomStatus>
      );
    case "host_ended":
      return (
        <RoomStatus icon={<CheckmarkCircle03 />} tone="info" title="The host ended the session" actions={backButton} details={facts}>
          Thanks for joining {name}. {recording}
        </RoomStatus>
      );
    case "removed":
      return (
        <RoomStatus icon={<UserRemove01 />} tone="warning" title="You were removed from this session" actions={backButton}>
          The host removed you from {name}. If you think that&apos;s a mistake, contact them or your admin.
        </RoomStatus>
      );
    case "moved":
      return (
        <RoomStatus
          icon={<Exchange01 />}
          tone="info"
          title="Your call moved to another tab"
          actions={<>{backButton}{phase !== "over" && rejoinButton("Use this tab instead", true)}</>}
        >
          You joined {name} from another tab, so we closed it here to stop you hearing yourself twice.
        </RoomStatus>
      );
    case "elsewhere":
      return (
        <RoomStatus
          icon={<Exchange01 />}
          tone="info"
          title="You joined from another device"
          actions={<>{backButton}{phase !== "over" && rejoinButton("Join here instead", true)}</>}
        >
          You&apos;re in {name} on another device or browser now. You can only be in a call once, so
          we disconnected you here. Joining here moves you back.
        </RoomStatus>
      );
    case "connection_lost":
      return (
        <RoomStatus icon={<WifiOff01 />} tone="error" title="You lost connection" actions={<>{backButton}{rejoinButton()}</>}>
          We couldn&apos;t reconnect you to {name}. Check your internet connection, then rejoin.
        </RoomStatus>
      );
  }
}
