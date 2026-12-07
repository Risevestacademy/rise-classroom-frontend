import type { ApiLiveSession } from "@/lib/live-sessions";
import {
  ADMIN,
  at,
  COHORT,
  fullName,
  INSTRUCTORS,
  MENTORS,
  STUDENTS,
  trackName,
} from "@/components/landing/showcase/demo/fixtures/data";
import { type MockRoute, ok } from "@/components/landing/showcase/demo/mock-fetch";

const host = (p: { id: string; first: string; last: string }) => ({ id: p.id, name: fullName(p), displayName: p.first, image: null });

const [grace, daniel, ifeoma] = INSTRUCTORS;
const [tunde, kemi] = MENTORS;

type SessionSeed = Pick<ApiLiveSession, "id" | "title" | "type" | "status"> & {
  description: string;
  host: { id: string; first: string; last: string };
  day: number;
  hour: number;
  minutes?: number;
  track?: string;
  mentorId?: string;
};

const SEEDS: SessionSeed[] = [
  { id: "ls-1", title: "Design critique: onboarding flows", type: "TRACK_MEETING", status: "LIVE", description: "Bring your onboarding flow for a group critique.", host: grace, day: 0, hour: new Date().getUTCHours() + 1, track: "track-design" },
  { id: "ls-2", title: "Monthly town hall", type: "TOWNHALL", status: "SCHEDULED", description: "Program updates, wins and Q&A with the whole academy.", host: ADMIN, day: 1, hour: 17 },
  { id: "ls-3", title: "React state, the practical way", type: "TRACK_MEETING", status: "SCHEDULED", description: "Lifting state, context and when to reach for a store.", host: daniel, day: 1, hour: 11, track: "track-frontend" },
  { id: "ls-4", title: "Portfolio review with Tunde", type: "MENTORSHIP_GROUP", status: "SCHEDULED", description: "Walk through your case studies and get feedback.", host: tunde, day: 2, hour: 15, track: "track-design", mentorId: tunde.id },
  { id: "ls-5", title: "SQL joins workshop", type: "TRACK_MEETING", status: "SCHEDULED", description: "Inner, outer and self joins on a real dataset.", host: ifeoma, day: 3, hour: 10, track: "track-data" },
  { id: "ls-6", title: "Usability testing basics", type: "TRACK_MEETING", status: "SCHEDULED", description: "Plan, run and report a five-person usability test.", host: grace, day: 4, hour: 13, track: "track-design" },
  { id: "ls-7", title: "Code review clinic", type: "MENTORSHIP_GROUP", status: "SCHEDULED", description: "Bring a pull request; leave with better habits.", host: kemi, day: 5, hour: 16, track: "track-frontend", mentorId: kemi.id },
  { id: "ls-8", title: "Typography and hierarchy", type: "TRACK_MEETING", status: "ENDED", description: "Type scales, rhythm and reading order.", host: grace, day: -2, hour: 13, track: "track-design" },
  { id: "ls-9", title: "Weekly mentorship check-in", type: "MENTORSHIP_GROUP", status: "ENDED", description: "Wins, blockers and goals for the week.", host: tunde, day: -3, hour: 16, track: "track-design", mentorId: tunde.id },
  { id: "ls-10", title: "Accessibility in practice", type: "TRACK_MEETING", status: "ENDED", description: "Keyboard, contrast and screen reader checks.", host: daniel, day: -5, hour: 11, track: "track-frontend" },
];

export const LIVE_SESSIONS: ApiLiveSession[] = SEEDS.map((seed) => ({
  id: seed.id,
  title: seed.title,
  description: seed.description,
  roomName: seed.id,
  type: seed.type,
  status: seed.status,
  hostId: seed.host.id,
  host: host(seed.host),
  scheduledStartAt: at(seed.day, seed.hour),
  scheduledEndAt: at(seed.day, seed.hour + 1, seed.minutes ?? 0),
  actualStartedAt: seed.status === "LIVE" || seed.status === "ENDED" ? at(seed.day, seed.hour) : null,
  actualEndedAt: seed.status === "ENDED" ? at(seed.day, seed.hour + 1) : null,
  timezone: "Africa/Lagos",
  track: seed.track ? { id: seed.track, name: trackName(seed.track) } : null,
  trackIds: seed.track ? [seed.track] : [],
  cohort: { id: COHORT.id, name: COHORT.name },
  mentorId: seed.mentorId ?? null,
  mentorshipId: null,
  seriesId: null,
}));

const [seyi, zainab] = STUDENTS;

const NOTIFICATIONS = [
  { title: "Design critique is live", body: "Grace Adeyemi started “Design critique: onboarding flows”. Join now.", type: "LIVE_SESSION_SCHEDULED", actor: grace, minutes: 4, data: { liveSessionId: "ls-1", live: true } },
  { title: "New submission", body: `${fullName(zainab)} submitted “Redesign a checkout flow”.`, type: "ASSIGNMENT_SUBMITTED", actor: zainab, minutes: 38 },
  { title: "Town hall tomorrow", body: "The monthly town hall starts tomorrow at 5:00 PM.", type: "LIVE_CLASS_REMINDER", actor: ADMIN, minutes: 120, data: { liveSessionId: "ls-2" } },
  { title: "Assignment graded", body: "“Wireframe a booking app” was graded: 88/100.", type: "ASSIGNMENT_GRADED", actor: grace, minutes: 300 },
  { title: "Welcome to Cohort 2026", body: `${fullName(seyi)} and 11 others joined the cohort.`, type: "SYSTEM", actor: null, minutes: 2880 },
].map((item, index) => ({
  id: `n-${index + 1}`,
  title: item.title,
  body: item.body,
  message: item.body,
  type: item.type,
  actor: item.actor ? { id: item.actor.id, name: fullName(item.actor), image: null, role: "INSTRUCTOR" } : null,
  data: item.data ?? {},
  entityType: item.data ? "LIVE_SESSION" : null,
  entityId: item.data?.liveSessionId ?? null,
  isRead: index > 1,
  createdAt: new Date(Date.now() - item.minutes * 60_000).toISOString(),
}));

/** The host and the people the session is for: its track's students, or everyone for a town hall. */
function participants(sessionId: string) {
  const session = SEEDS.find((seed) => seed.id === sessionId) ?? SEEDS[0];
  const people = STUDENTS.filter((student) => !session.track || student.track === session.track);
  return [
    { userId: session.host.id, name: fullName(session.host), displayName: session.host.first, image: null, platformRole: "INSTRUCTOR", sessionRole: "HOST" as const },
    ...people.map((student) => ({
      userId: student.id,
      name: fullName(student),
      displayName: student.first,
      image: null,
      platformRole: "STUDENT",
      sessionRole: "PARTICIPANT" as const,
    })),
  ];
}

/** Who can see a session: admins see all; others their track's, their own and town halls. */
export type Viewer = { role: "admin" | "mentor" | "instructor" | "student"; id: string; track?: string; mentor?: string };

function canSee(viewer: Viewer, session: SessionSeed) {
  if (viewer.role === "admin" || session.type === "TOWNHALL") return true;
  if (session.host.id === viewer.id) return true;
  if (session.mentorId) return session.mentorId === viewer.id || session.mentorId === viewer.mentor;
  return session.track === viewer.track;
}

export const sharedRoutes = (viewer: Viewer): MockRoute[] => [
  [
    "GET",
    /^\/live-sessions\/([^/]+)\/participants$/,
    (_, [, id]) => {
      const items = participants(id);
      return ok({ items, total: items.length });
    },
  ],
  [
    "GET",
    /^\/live-sessions$/,
    ({ query }) => {
      const from = query.get("from");
      const to = query.get("to");
      const items = LIVE_SESSIONS.filter(
        (session, index) =>
          canSee(viewer, SEEDS[index]) &&
          (!from || session.scheduledEndAt >= from) &&
          (!to || session.scheduledStartAt <= to),
      );
      return ok({ items, nextCursor: null });
    },
  ],
  ["GET", /^\/live-sessions\/([^/]+)$/, (_, [, id]) => ok(LIVE_SESSIONS.find((s) => s.id === id) ?? LIVE_SESSIONS[0])],
  [
    "GET",
    /^\/notifications$/,
    () => ({
      success: true,
      data: NOTIFICATIONS,
      metadata: { unreadCount: 2, pagination: { totalItems: NOTIFICATIONS.length, hasNext: false } },
    }),
  ],
  ["GET", /^\/notifications\/unread-count$/, () => ok({ count: 2, unreadCount: 2 })],
  ["POST", /^\/live-sessions$/, ({ body }) => ok({ ...LIVE_SESSIONS[1], ...(body as object), id: `ls-new-${Date.now()}`, status: "SCHEDULED" })],
];
