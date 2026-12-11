import { queryOptions } from "@tanstack/react-query";

import { api, ApiError, type Envelope } from "@/lib/api";
import {
  describeRepeat,
  fieldTime,
  fromDateKey,
  fromRrule,
  monthNames,
  weekdayNames,
} from "@/lib/calendar";
import type { JoinBlock } from "@/lib/live-room";

type Person = {
  id: string;
  name: string;
  displayName?: string | null;
  image?: string | null;
};

/** A session as the API returns it. */
export type ApiLiveSession = {
  id: string;
  title: string;
  description?: string | null;
  roomName: string;
  type:
    | "TOWNHALL"
    | "TRACK_MEETING"
    | "MENTORSHIP_GROUP"
    | "MENTORSHIP_PAIR"
    | "EXPLICIT_INVITE";
  status: "SCHEDULED" | "LIVE" | "ENDED" | "CANCELLED" | "MISSED";
  hostId: string;
  host?: Person | null;
  scheduledStartAt: string;
  scheduledEndAt: string;
  actualStartedAt?: string | null;
  actualEndedAt?: string | null;
  timezone?: string | null;
  /** Track meetings: the first invited track. */
  track?: { id: string; name: string } | null;
  /** Track meetings: every invited track. */
  trackIds?: string[];
  cohort?: { id: string; name: string } | null;
  /** Mentorship sessions: the mentor, and for a pair, the mentorship. */
  mentorId?: string | null;
  mentorshipId?: string | null;
  /** Set on the sessions of a repeating series. */
  seriesId?: string | null;
  /** Track meetings can be about a published topic or lesson. */
  linkedTopic?: { id: string; title: string } | null;
  linkedLesson?: {
    id: string;
    title: string;
    topic?: { id: string; title: string };
  } | null;
};

/** The curriculum a track meeting covers, when it's linked to some. */
export type ContentLink = { type: "TOPIC" | "LESSON"; id: string };

/** `GET /live-sessions/:id/entry`: whether, and how, the signed-in user may join. */
export type SessionEntry = {
  session: Pick<
    ApiLiveSession,
    | "id"
    | "title"
    | "description"
    | "type"
    | "status"
    | "scheduledStartAt"
    | "scheduledEndAt"
    | "timezone"
  > & {
    host?: Person | null;
  };
  participant: {
    userId: string;
    platformRole: string;
    sessionRole: "HOST" | "MODERATOR" | "PARTICIPANT";
  };
  join: {
    eligible: boolean;
    canJoinNow: boolean;
    blockedReason: "NOT_STARTED" | "ENDED" | "CANCELLED" | "REMOVED" | null;
    canStart: boolean;
  };
  permissions: {
    canJoin: boolean;
    canViewParticipants: boolean;
    canReadChat: boolean;
    canSendChat: boolean;
    canPublishMedia: boolean;
    canShareScreen: boolean;
    canModerate: boolean;
  };
  chat: {
    canRead: boolean;
    canSend: boolean;
    maxLength: number;
    realtimeTopic: string;
  };
};

export type SessionParticipant = {
  userId: string;
  name: string;
  displayName?: string | null;
  image?: string | null;
  platformRole: string;
  sessionRole: SessionEntry["participant"]["sessionRole"];
  /** Only shown to hosts and moderators. */
  email?: string;
};

export type ChatMessage = {
  id: string;
  body: string;
  clientMessageId?: string | null;
  createdAt: string;
  sender: Person & { sessionRole?: SessionEntry["participant"]["sessionRole"] };
};

/** A session ready to show, in the session's own time zone. */
export type LiveSession = {
  id: string;
  title: string;
  description: string;
  type: ApiLiveSession["type"];
  timeZone: string;
  seriesId: string | null;
  status: "live" | "upcoming" | "completed" | "cancelled";
  /** "2026-11-23", in the session's time zone. */
  date: string;
  /** "19:00" */
  startTime: string;
  endTime: string;
  startsAt: string;
  endsAt: string;
  /** The day it ends, in the session's time zone. */
  endDate: string;
  trackId: string | null;
  trackName: string;
  hostId: string;
  hostName: string;
  mentorId: string | null;
  mentorshipId: string | null;
  cohortId?: string | null;
  /** Track meetings: every invited track. */
  trackIds?: string[];
  /** The lesson or topic it's about, when it's linked to one. */
  linkedContent?: (ContentLink & { title: string }) | null;
};

/** Rise runs on Lagos time; a session can name another zone. */
export const DEFAULT_TIME_ZONE = "Africa/Lagos";

const statuses = {
  LIVE: "live",
  SCHEDULED: "upcoming",
  ENDED: "completed",
  CANCELLED: "cancelled",
  // Nobody started it; shown like any other session whose time is over.
  MISSED: "completed",
} as const;

export const typeNames: Record<ApiLiveSession["type"], string> = {
  TOWNHALL: "Town hall",
  TRACK_MEETING: "Track meeting",
  MENTORSHIP_GROUP: "Mentorship",
  MENTORSHIP_PAIR: "Mentorship",
  EXPLICIT_INVITE: "Invite only",
};

/** The date ("2026-11-23") and time ("19:00") of an instant in a time zone. */
export function zonedParts(iso: string, timeZone = DEFAULT_TIME_ZONE) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

export const personName = (person?: Person | null) =>
  person?.displayName || person?.name || "";

/** How long past its end a session still counts as live, for classes that run over. */
export const OVERRUN_MS = 60 * 60_000;

/**
 * The status to show. The backend never closes a session by itself: one
 * nobody started stays SCHEDULED, and one nobody ended stays LIVE. So a
 * scheduled session whose time is over, or a live one an hour past its end,
 * shows as completed.
 * PENDING-BACKEND: drop this once sessions end on their own.
 */
function shownStatus(
  session: ApiLiveSession,
  now: number,
): LiveSession["status"] {
  const end = Date.parse(session.scheduledEndAt);
  if (session.status === "SCHEDULED" && end <= now) return "completed";
  if (session.status === "LIVE" && end + OVERRUN_MS <= now) return "completed";
  // A status the backend added later shouldn't break the screens.
  return statuses[session.status] ?? (end <= now ? "completed" : "upcoming");
}

export function toLiveSession(
  session: ApiLiveSession,
  now = Date.now(),
): LiveSession {
  const zone = session.timezone || DEFAULT_TIME_ZONE;
  const start = zonedParts(session.scheduledStartAt, zone);
  const moreTracks = (session.trackIds?.length ?? 1) - 1;
  return {
    id: session.id,
    title: session.title,
    description: session.description ?? "",
    type: session.type,
    timeZone: zone,
    seriesId: session.seriesId ?? null,
    status: shownStatus(session, now),
    date: start.date,
    startTime: start.time,
    endTime: zonedParts(session.scheduledEndAt, zone).time,
    startsAt: session.scheduledStartAt,
    endsAt: session.scheduledEndAt,
    endDate: zonedParts(session.scheduledEndAt, zone).date,
    trackId: session.track?.id ?? null,
    trackName: session.track
      ? `${session.track.name}${moreTracks > 0 ? ` + ${moreTracks} more` : ""}`
      : (session.cohort?.name ?? typeNames[session.type]),
    hostId: session.hostId,
    hostName: personName(session.host),
    mentorId: session.mentorId ?? null,
    mentorshipId: session.mentorshipId ?? null,
    cohortId: session.cohort?.id ?? null,
    trackIds: session.trackIds ?? (session.track ? [session.track.id] : []),
    linkedContent: session.linkedLesson
      ? { type: "LESSON", id: session.linkedLesson.id, title: session.linkedLesson.title }
      : session.linkedTopic
        ? { type: "TOPIC", id: session.linkedTopic.id, title: session.linkedTopic.title }
        : null,
  };
}

/** "Sat, Nov 7 2026" */
export function sessionDate(dateKey: string) {
  const date = fromDateKey(dateKey);
  return `${weekdayNames[date.getDay()].slice(0, 3)}, ${monthNames[date.getMonth()].slice(0, 3)} ${date.getDate()} ${date.getFullYear()}`;
}

/** "7:00 PM - 8:00 PM" */
export function sessionTime(
  session: Pick<LiveSession, "startTime" | "endTime">,
) {
  const clock = (time: string) => fieldTime(time).replace(/(AM|PM)$/, " $1");
  return `${clock(session.startTime)} - ${clock(session.endTime)}`;
}

/** "Wed, September 24 9:00 PM", as on the design's entrance screen. */
export function sessionWhen(session: Pick<LiveSession, "date" | "startTime">) {
  const date = fromDateKey(session.date);
  const time = fieldTime(session.startTime).replace(/(AM|PM)$/, " $1");
  return `${weekdayNames[date.getDay()].slice(0, 3)}, ${monthNames[date.getMonth()]} ${date.getDate()} ${time}`;
}

/** The session's start and end as moments in time. */
export const sessionSpan = (
  session: Pick<LiveSession, "startsAt" | "endsAt">,
) => ({
  start: new Date(session.startsAt),
  end: new Date(session.endsAt),
});

/** Why the signed-in user can't join yet, if anything. A host can start it. */
export function joinBlockFor(entry: SessionEntry): JoinBlock | undefined {
  if (!entry.join.eligible) return "not_eligible";
  if (entry.join.blockedReason === "ENDED") return "ended";
  if (entry.join.blockedReason === "CANCELLED") return "cancelled";
  if (entry.join.blockedReason === "REMOVED") return "removed";
  if (entry.join.blockedReason === "NOT_STARTED" && !entry.join.canStart)
    return "too_early";
  return undefined;
}

/** What the backend lets someone do once they're in the room. */
export type RoomAccess = {
  userId: string;
  sessionRole: SessionEntry["participant"]["sessionRole"];
  /** e.g. "INSTRUCTOR", for the label beside their name. */
  platformRole: string;
  canShareScreen: boolean;
  canModerate: boolean;
  canReadChat: boolean;
  canSendChat: boolean;
  chatMaxLength: number;
};

export const roomAccess = (entry: SessionEntry): RoomAccess => ({
  userId: entry.participant.userId,
  sessionRole: entry.participant.sessionRole,
  platformRole: entry.participant.platformRole,
  canShareScreen: entry.permissions.canShareScreen,
  canModerate: entry.permissions.canModerate,
  canReadChat: entry.chat.canRead,
  canSendChat: entry.chat.canSend,
  chatMaxLength: entry.chat.maxLength,
});

/** The entry details as a session to show. */
export const entrySession = (entry: SessionEntry) =>
  toLiveSession({
    ...entry.session,
    roomName: "",
    hostId: entry.session.host?.id ?? "",
  });

type ListFilter = { from?: string; to?: string; mentorId?: string };

/** Every session the signed-in user can see between two instants (all of them without a range). */
async function listLiveSessions(range: ListFilter) {
  const items: ApiLiveSession[] = [];
  let cursor: string | undefined;
  // A few pages is plenty for a week, or the whole list until it's paginated on screen.
  for (let page = 0; page < 5; page += 1) {
    const { data } = await api.get<
      Envelope<{ items: ApiLiveSession[]; nextCursor?: string | null }>
    >("/live-sessions", {
      query: { ...range, limit: 100, cursor },
    });
    items.push(...data.items);
    if (!data.nextCursor) break;
    cursor = data.nextCursor;
  }
  return items
    .map((session) => toLiveSession(session))
    .filter((session) => session.status !== "cancelled");
}

/** Who came to a finished session, from `GET /live-sessions/:id/attendance`. */
export type AttendanceRecord = {
  userId: string;
  name: string;
  displayName?: string | null;
  image?: string | null;
  /** Present once connected for 5 minutes and 60% of the session. */
  status: "PRESENT" | "ABSENT";
  connectedSeconds: number;
};

type ApiAttendance = {
  attendances: {
    user: {
      id: string;
      name: string;
      displayName?: string | null;
      image?: string | null;
    };
    status: AttendanceRecord["status"];
    totalConnectedSeconds: number;
  }[];
};

/** A session's recording, from `GET /live-sessions/:id/recording`. */
export type TranscriptSegment = {
  id: string;
  speakerName: string | null;
  startMs: number;
  text: string;
};

export type SessionTranscript = {
  status: "NOT_STARTED" | "PROCESSING" | "READY" | "FAILED";
  segments: TranscriptSegment[];
};

export type SessionRecording = {
  id: string;
  status: "NOT_STARTED" | "RECORDING" | "PROCESSING" | "READY" | "FAILED";
  durationSeconds: number | null;
  startedAt?: string | null;
};

export const liveSessionKeys = {
  all: ["live-sessions"] as const,
  list: (range: ListFilter) => ["live-sessions", "list", range] as const,
  participants: (id: string) => ["live-sessions", id, "participants"] as const,
  attendance: (id: string) => ["live-sessions", id, "attendance"] as const,
  recording: (id: string) => ["live-sessions", id, "recording"] as const,
  recordingUrl: (id: string) =>
    ["live-sessions", id, "recording", "url"] as const,
  transcript: (id: string) => ["live-sessions", id, "transcript"] as const,
  chat: (id: string) => ["live-sessions", id, "chat"] as const,
  session: (id: string) => ["live-sessions", id] as const,
  invitees: (id: string) => ["live-sessions", id, "invitees"] as const,
  series: (seriesId: string) => ["live-sessions", "series", seriesId] as const,
};

type ApiSeries = { rrule: string; endsOn?: string | null; timezone?: string | null };

export const liveSessionQueries = {
  /** `null` when it's gone or the user can't see it. */
  session: (id: string) =>
    queryOptions({
      queryKey: liveSessionKeys.session(id),
      queryFn: async () => {
        try {
          return toLiveSession(await getLiveSession(id));
        } catch (error) {
          if (error instanceof ApiError && [400, 403, 404].includes(error.status)) return null;
          throw error;
        }
      },
      retry: false,
    }),

  /** The guests of an explicit-invite session, or of every remaining occurrence in its series. */
  invitees: (id: string, seriesId?: string | null) =>
    queryOptions({
      queryKey: [...liveSessionKeys.invitees(id), seriesId ?? null],
      queryFn: async (): Promise<SessionInvitee[]> =>
        (
          await api.get<Envelope<ApiInvitee[]>>(
            seriesId
              ? `/live-sessions/series/${seriesId}/invitees`
              : `/live-sessions/${id}/invitees`,
          )
        ).data
          .filter((invitee) => !invitee.removedAt)
          .map((invitee) => ({
            id: invitee.user.id,
            name: invitee.user.name || invitee.user.email,
            email: invitee.user.email,
          })),
    }),

  /** How a series repeats, e.g. "Weekly on Friday"; null if the rule can't be shown. */
  repeat: (session: Pick<LiveSession, "seriesId" | "date">) =>
    queryOptions({
      queryKey: liveSessionKeys.series(session.seriesId ?? ""),
      queryFn: async () =>
        (
          await api.get<Envelope<ApiSeries>>(
            `/live-sessions/series/${session.seriesId}`,
          )
        ).data,
      select: (series) => {
        const endsOn = series.endsOn
          ? zonedParts(series.endsOn, series.timezone || DEFAULT_TIME_ZONE).date
          : null;
        const rule = fromRrule(series.rrule, endsOn);
        return rule && describeRepeat(rule, fromDateKey(session.date));
      },
      enabled: Boolean(session.seriesId),
      staleTime: 5 * 60_000,
    }),

  list: (range: ListFilter = {}) =>
    queryOptions({
      queryKey: liveSessionKeys.list(range),
      queryFn: () => listLiveSessions(range),
    }),

  /** `null` when the session wasn't recorded. */
  recording: (id: string) =>
    queryOptions({
      queryKey: liveSessionKeys.recording(id),
      queryFn: async () => {
        try {
          return (
            await api.get<Envelope<SessionRecording>>(
              `/live-sessions/${id}/recording`,
            )
          ).data;
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) return null;
          throw error;
        }
      },
      retry: false,
    }),

  /** A link to watch it, valid for an hour. */
  recordingUrl: (id: string) =>
    queryOptions({
      queryKey: liveSessionKeys.recordingUrl(id),
      queryFn: async () =>
        (
          await api.get<Envelope<{ signedUrl: string }>>(
            `/live-sessions/${id}/recording/url`,
          )
        ).data.signedUrl,
      // A fresh link would restart the video, so keep this one while watching.
      staleTime: 50 * 60_000,
      refetchOnWindowFocus: false,
      retry: false,
    }),

  /** `null` when there's no transcript for the session. */
  transcript: (id: string) =>
    queryOptions({
      queryKey: liveSessionKeys.transcript(id),
      queryFn: async () => {
        try {
          return (
            await api.get<Envelope<SessionTranscript>>(
              `/live-sessions/${id}/transcript`,
            )
          ).data;
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) return null;
          throw error;
        }
      },
      retry: false,
    }),

  /** Present first, then the rest. */
  attendance: (id: string) =>
    queryOptions({
      queryKey: liveSessionKeys.attendance(id),
      queryFn: async (): Promise<AttendanceRecord[]> =>
        (
          await api.get<Envelope<ApiAttendance>>(
            `/live-sessions/${id}/attendance`,
          )
        ).data.attendances
          .map((record) => ({
            userId: record.user.id,
            name: record.user.name,
            displayName: record.user.displayName,
            image: record.user.image,
            status: record.status,
            connectedSeconds: record.totalConnectedSeconds,
          }))
          .sort(
            (a, b) =>
              Number(b.status === "PRESENT") - Number(a.status === "PRESENT"),
          ),
      retry: false,
    }),

  participants: (id: string) =>
    queryOptions({
      queryKey: liveSessionKeys.participants(id),
      queryFn: async () =>
        (
          await api.get<
            Envelope<{ items: SessionParticipant[]; total: number }>
          >(`/live-sessions/${id}/participants`)
        ).data.items,
    }),

  /** The latest page of chat, oldest first. */
  chat: (id: string) =>
    queryOptions({
      queryKey: liveSessionKeys.chat(id),
      queryFn: async () =>
        (
          await api.get<Envelope<{ items: ChatMessage[] }>>(
            `/live-sessions/${id}/chat/messages`,
            { query: { limit: 100 } },
          )
        ).data.items,
      staleTime: Infinity,
    }),
};

export const getSessionEntry = async (
  id: string,
  options?: { cookie?: string },
) =>
  (
    await api.get<Envelope<SessionEntry>>(`/live-sessions/${id}/entry`, {
      cache: "no-store",
      headers: options?.cookie ? { cookie: options.cookie } : undefined,
    })
  ).data;

export const getLiveSession = async (
  id: string,
  options?: { cookie?: string },
) =>
  (
    await api.get<Envelope<ApiLiveSession>>(`/live-sessions/${id}`, {
      cache: "no-store",
      headers: options?.cookie ? { cookie: options.cookie } : undefined,
    })
  ).data;

export const startLiveSession = (id: string) =>
  api.post(`/live-sessions/${id}/start`);

export const sendChatMessage = async (
  id: string,
  body: string,
  clientMessageId: string,
) =>
  (
    await api.post<
      Envelope<{
        message: ChatMessage;
        delivered: boolean | null;
        duplicate: boolean;
      }>
    >(`/live-sessions/${id}/chat/messages`, { body, clientMessageId })
  ).data;

export type LiveSessionType = ApiLiveSession["type"];

/** `POST /live-sessions`. Which ids are needed depends on the type; see `sessionTypes`. */
export type CreateLiveSessionInput = {
  type: LiveSessionType;
  title: string;
  description?: string;
  hostId?: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  timezone: string;
  cohortId?: string;
  trackId?: string;
  /** Track meetings with several tracks, instead of `trackId`. */
  trackIds?: string[];
  mentorId?: string;
  mentorshipId?: string;
  studentProfileId?: string;
  inviteeIds?: string[];
  /** Track meetings only: published curriculum it covers. */
  contentLink?: ContentLink;
};

/** `POST /live-sessions/series`: a session that repeats, as an iCalendar RRULE. */
export type CreateLiveSessionSeriesInput = Omit<
  CreateLiveSessionInput,
  "scheduledEndAt"
> & {
  rrule: string;
  endsOn?: string;
  defaultDurationMinutes: number;
};

export const createLiveSession = async (input: CreateLiveSessionInput) =>
  (await api.post<Envelope<ApiLiveSession>>("/live-sessions", input)).data;

export const createLiveSessionSeries = async (
  input: CreateLiveSessionSeriesInput,
) => (await api.post<Envelope<unknown>>("/live-sessions/series", input)).data;

/** `PATCH /live-sessions/:id`. Who it's for and who hosts it can't change. */
export type UpdateLiveSessionInput = {
  /** Required for a session in a series. */
  scope?: "THIS_OCCURRENCE" | "THIS_AND_FUTURE_OCCURRENCES" | "ALL_OCCURRENCES";
  title?: string;
  description?: string;
  scheduledStartAt?: string;
  scheduledEndAt?: string;
  timezone?: string;
  /** Leave out to keep it, `null` to clear it. */
  contentLink?: ContentLink | null;
};

export const updateLiveSession = async (
  id: string,
  input: UpdateLiveSessionInput,
) =>
  (await api.patch<Envelope<ApiLiveSession>>(`/live-sessions/${id}`, input))
    .data;

export const cancelLiveSession = (id: string) =>
  api.post(`/live-sessions/${id}/cancel`, {});

type ApiInvitee = {
  userId: string;
  removedAt?: string | null;
  user: { id: string; name: string; email: string };
};

export type SessionInvitee = { id: string; name: string; email: string };

/** Explicit-invite sessions only; a series path covers its remaining occurrences. */
const inviteesPath = (id: string, seriesId?: string | null) =>
  seriesId ? `/live-sessions/series/${seriesId}/invitees` : `/live-sessions/${id}/invitees`;

export const addInvitees = (id: string, inviteeIds: string[], seriesId?: string | null) =>
  api.post(inviteesPath(id, seriesId), { inviteeIds });

export const removeInvitee = (id: string, userId: string, seriesId?: string | null) =>
  api.delete(`${inviteesPath(id, seriesId)}/${userId}`);

/**
 * `POST /live-sessions/:id/invite`: brings people into a call that's live
 * now, whatever its type. They get a notification to join. People the host
 * removed answer 409 and need readmitting instead.
 */
export const inviteToCall = async (id: string, userIds: string[]) =>
  (
    await api.post<Envelope<{ invited: { userId: string; name: string }[] }>>(
      `/live-sessions/${id}/invite`,
      { userIds },
    )
  ).data.invited;

/** The instant a wall-clock date and time ("2026-11-23", "19:00") happen in a time zone. */
export function zonedTimeToIso(
  date: string,
  time: string,
  timeZone = DEFAULT_TIME_ZONE,
) {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const wanted = Date.UTC(year, month - 1, day, hours, minutes);
  let guess = wanted;
  // Twice settles it, even across a daylight-saving change.
  for (let i = 0; i < 2; i += 1) {
    const shown = zonedParts(new Date(guess).toISOString(), timeZone);
    const [y, m, d] = shown.date.split("-").map(Number);
    const [h, min] = shown.time.split(":").map(Number);
    guess += wanted - Date.UTC(y, m - 1, d, h, min);
  }
  return new Date(guess).toISOString();
}

/** How early the host can go in and start a session. */
export const START_WINDOW_MS = 15 * 60_000;

/**
 * Where a session stands right now, for its badge and whether Join works.
 * Staff (`early`) can go in from 15 minutes before the start, so the host can
 * start it; students can join once it's live.
 */
export function sessionStanding(
  session: LiveSession,
  now: number,
  { early = true }: { early?: boolean } = {},
) {
  if (session.status === "live")
    return { joinable: true, label: "Live now", status: "success" } as const;
  if (session.status !== "upcoming")
    return { joinable: false, label: "Ended", status: "neutral" } as const;
  const { start, end } = sessionSpan(session);
  // Never started, and its time is over.
  if (end.getTime() <= now)
    return { joinable: false, label: "Ended", status: "neutral" } as const;
  const joinable = early && start.getTime() - now <= START_WINDOW_MS;
  const minutes = Math.ceil((start.getTime() - now) / 60_000);
  if (minutes <= 0)
    return { joinable, label: "Starting soon", status: "info" } as const;
  const label =
    minutes < 60
      ? `In ${minutes} ${minutes === 1 ? "Minute" : "Minutes"}`
      : `In ${Math.round(minutes / 60)} ${minutes < 90 ? "Hour" : "Hours"}`;
  return { joinable, label, status: "info" } as const;
}

const DAY_MS = 86_400_000;

/** "Today", "Tomorrow" or "In 9 days", counted in the session's time zone. */
export function daysUntil(session: LiveSession, now: number) {
  const today = zonedParts(new Date(now).toISOString(), session.timeZone).date;
  const days = Math.round(
    (Date.parse(`${session.date}T00:00:00Z`) -
      Date.parse(`${today}T00:00:00Z`)) /
      DAY_MS,
  );
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

/**
 * The next month of sessions, from the start of yesterday so nothing on
 * today is missed in any time zone. Whole days keep the query key steady.
 */
export function upcomingRange(now: number, days = 31) {
  const day = Math.floor(now / DAY_MS) * DAY_MS;
  const iso = (ms: number) => new Date(ms).toISOString().replace(".000Z", "Z");
  return { from: iso(day - DAY_MS), to: iso(day + (days + 1) * DAY_MS) };
}

/** A student's sessions with their mentor: their own pair sessions and the mentor's groups. */
export const isMentorshipWith = (
  session: LiveSession,
  mentor: { id: string; mentorshipId: string },
) =>
  (session.type === "MENTORSHIP_PAIR" &&
    session.mentorshipId === mentor.mentorshipId) ||
  (session.type === "MENTORSHIP_GROUP" && session.mentorId === mentor.id);

/**
 * Sessions a student is invited to: town halls and track meetings for their
 * cohort and tracks, and sessions with their mentor. Invite-only sessions
 * aren't counted, as their guest lists take a request each.
 */
export function isForStudent(
  session: LiveSession,
  student: {
    cohortIds: Set<string>;
    trackIds: Set<string>;
    mentor?: { id: string; mentorshipId: string } | null;
  },
) {
  const inCohort = !session.cohortId || student.cohortIds.has(session.cohortId);
  switch (session.type) {
    case "TOWNHALL":
      return inCohort;
    case "TRACK_MEETING":
      return inCohort && (session.trackIds ?? []).some((id) => student.trackIds.has(id));
    case "MENTORSHIP_GROUP":
    case "MENTORSHIP_PAIR":
      return Boolean(student.mentor) && isMentorshipWith(session, student.mentor!);
    default:
      return false;
  }
}

/** Sessions someone hosts or mentors in. */
export const isRunBy = (session: LiveSession, userId: string) =>
  session.hostId === userId || session.mentorId === userId;

/** A session as a row of the "Upcoming sessions" cards. */
export function toUpcomingSession(session: LiveSession, now: number) {
  return {
    id: session.id,
    date: sessionDate(session.date),
    time: sessionTime(session),
    until: session.status === "live" ? "Live now" : daysUntil(session, now),
  };
}

const isAhead = (session: LiveSession) =>
  session.status === "live" || session.status === "upcoming";

/** How far ahead the Upcoming tab looks, as Google Calendar's "upcoming" does. */
export const UPCOMING_WINDOW_MS = 2 * DAY_MS;

/**
 * Live now, or starting within the next two days and not over yet. Every
 * occurrence of a repeating session counts on its own, so a daily one shows
 * today and tomorrow.
 */
export const isComingUp = (session: LiveSession, now: number) =>
  session.status === "live" ||
  (session.status === "upcoming" &&
    Date.parse(session.endsAt) > now &&
    Date.parse(session.startsAt) - now <= UPCOMING_WINDOW_MS);

/** How far ahead the All tab lists sessions; later ones stay on the calendar. */
export const ALL_TAB_WINDOW_MS = 7 * DAY_MS;

/** On the All tab: live, finished, or starting within the next 7 days. */
export const isOnAllTab = (session: LiveSession, now: number) =>
  session.status !== "upcoming" ||
  Date.parse(session.startsAt) - now <= ALL_TAB_WINDOW_MS;

/** The address anyone invited can open; it sends each role to the same room. */
export const sessionShareLink = (sessionId: string, origin: string) =>
  new URL(`/live/${sessionId}`, origin).href;

/**
 * A repeating session only once: the occurrence that's live, or else the next
 * one. Its later occurrences stay on the calendar, and past ones stay listed.
 */
export function nextOfEachSeries(sessions: LiveSession[]) {
  const comesFirst = (a: LiveSession, b: LiveSession) =>
    a.status !== b.status
      ? a.status === "live"
      : Date.parse(a.startsAt) < Date.parse(b.startsAt);
  const next = new Map<string, LiveSession>();
  for (const session of sessions) {
    if (!session.seriesId || !isAhead(session)) continue;
    const kept = next.get(session.seriesId);
    if (!kept || comesFirst(session, kept)) next.set(session.seriesId, session);
  }
  return sessions.filter(
    (session) =>
      !session.seriesId ||
      !isAhead(session) ||
      next.get(session.seriesId) === session,
  );
}

const relevance = { live: 0, upcoming: 1, completed: 2, cancelled: 3 };

/**
 * Most relevant first: live now, then everything still to come (soonest
 * first, so later today leads), then finished ones (latest first).
 */
export function byRelevance(a: LiveSession, b: LiveSession) {
  if (a.status !== b.status) return relevance[a.status] - relevance[b.status];
  const sooner = a.startsAt.localeCompare(b.startsAt);
  return a.status === "upcoming" || a.status === "live" ? sooner : -sooner;
}

/** Sessions still to come or running now: live ones first, then soonest first. */
export function stillAhead(sessions: LiveSession[], now: number) {
  return sessions
    .filter(
      (session) =>
        session.status === "live" ||
        (session.status === "upcoming" && Date.parse(session.endsAt) > now),
    )
    .sort((a, b) =>
      a.status === b.status
        ? a.startsAt.localeCompare(b.startsAt)
        : a.status === "live"
          ? -1
          : 1,
    );
}
