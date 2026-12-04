import type { AdminUser } from "@/lib/admin";
import type { CurriculumRecord } from "@/features/curriculum/types";
import {
  at,
  COHORT,
  COHORTS,
  email,
  fullName,
  INSTRUCTORS,
  lessonsDone,
  MENTORS,
  STUDENTS,
  TOTAL_LESSONS,
  TRACKS,
  trackName,
} from "@/components/landing/showcase/demo/fixtures/data";
import { type MockRoute, ok } from "@/components/landing/showcase/demo/mock-fetch";

const cohortRef = { id: COHORT.id, name: COHORT.name, year: COHORT.year };
const trackRef = (id: string) => ({ id, name: trackName(id) });

const base = (p: { id: string; first: string; last: string }, joinedDaysAgo: number) => ({
  id: p.id,
  name: fullName(p),
  firstName: p.first,
  lastName: p.last,
  displayName: p.first,
  email: email(p),
  image: null,
  status: "ACTIVE" as const,
  onboardingStatus: "COMPLETED" as const,
  onboardedAt: at(-joinedDaysAgo),
  createdAt: at(-joinedDaysAgo - 2),
  emailVerified: true,
});

export const ADMIN_USERS: AdminUser[] = [
  ...STUDENTS.map((s, index): AdminUser => {
    const done = lessonsDone(s.progress);
    const progress = { completedLessons: done, totalLessons: TOTAL_LESSONS, percentage: s.progress };
    return {
      ...base(s, 55 - index),
      role: "STUDENT",
      ...(s.invited && { onboardingStatus: "INVITED", onboardedAt: null, emailVerified: false }),
      location: "Lagos, Nigeria",
      studentProfile: [{ cohort: cohortRef, enrollment: [{ status: "ACTIVE", track: trackRef(s.track), progress }] }],
      learningProgress: progress,
    };
  }),
  ...INSTRUCTORS.map(
    (i, index): AdminUser => ({
      ...base(i, 70 - index),
      role: "INSTRUCTOR",
      instructorTrack: [{ cohort: cohortRef, track: trackRef(i.track) }],
    }),
  ),
  ...MENTORS.map(
    (m, index): AdminUser => ({
      ...base(m, 66 - index),
      role: "MENTOR",
      description: m.title,
      mentorTrack: [{ cohort: cohortRef, track: trackRef(m.track) }],
    }),
  ),
];

export const ADMIN_TRACKS = TRACKS.map((track) => ({
  ...track,
  status: "ACTIVE" as const,
  createdAt: at(-90),
  updatedAt: at(-30),
}));

export const ADMIN_COHORTS = COHORTS.map((cohort) => ({ ...cohort, createdAt: at(-90), updatedAt: at(-30) }));

const INSTRUCTOR_TRACKS = [...INSTRUCTORS, ...MENTORS].map((staff) => ({
  id: `it-${staff.id}`,
  instructorId: staff.id,
  trackId: staff.track,
  cohortId: COHORT.id,
  instructor: { id: staff.id, firstName: staff.first, lastName: staff.last, email: email(staff) },
  track: { ...trackRef(staff.track), status: "ACTIVE" as const },
}));

export const CURRICULA: CurriculumRecord[] = TRACKS.map((track, index) => ({
  id: `curriculum-${track.id}`,
  trackId: track.id,
  cohortId: COHORT.id,
  cohort: { id: COHORT.id, name: COHORT.name },
  title: `${track.name} Foundations`,
  description: track.description,
  status: "ONGOING",
  publishStatus: "PUBLISHED",
  progressMode: "SEQUENTIAL",
  totalModules: 6,
  totalLessons: TOTAL_LESSONS,
  totalAssignments: 8 - index,
  creatorId: INSTRUCTORS[index].id,
  creatorType: "INSTRUCTOR",
  createdAt: at(-80),
  updatedAt: at(-6),
})) as CurriculumRecord[];

function filterUsers(query: URLSearchParams) {
  const role = query.get("role");
  const status = query.get("status");
  const onboarding = query.get("onboardingStatus");
  const cohortId = query.get("cohortId");
  const trackId = query.get("trackId");
  const search = query.get("search")?.toLowerCase();
  return ADMIN_USERS.filter((user) => {
    if (role && user.role !== role) return false;
    if (status && user.status !== status) return false;
    if (onboarding && user.onboardingStatus !== onboarding) return false;
    const memberships = [...(user.studentProfile ?? []), ...(user.instructorTrack ?? []), ...(user.mentorTrack ?? [])];
    if (cohortId && !memberships.some((m) => m.cohort?.id === cohortId)) return false;
    if (
      trackId &&
      !memberships.some((m) =>
        "enrollment" in m ? m.enrollment?.some((e) => e.track?.id === trackId) : "track" in m && m.track?.id === trackId,
      )
    )
      return false;
    if (search && !`${user.name} ${user.email}`.toLowerCase().includes(search)) return false;
    return true;
  });
}

export const adminRoutes: MockRoute[] = [
  [
    "GET",
    /^\/admin\/users$/,
    ({ query }) => {
      const users = filterUsers(query);
      const limit = Number(query.get("limit") ?? 10) || 10;
      const pageNumber = Number(query.get("page") ?? 1) || 1;
      const items = users.slice((pageNumber - 1) * limit, pageNumber * limit);
      const students = ADMIN_USERS.filter((u) => u.role === "STUDENT" && u.onboardingStatus === "COMPLETED");
      return ok({
        items,
        page: pageNumber,
        limit,
        total: users.length,
        totalPages: Math.max(1, Math.ceil(users.length / limit)),
        ...(query.get("role") === "MENTOR" && {
          summary: { totalMentors: MENTORS.length, activeStudents: students.length, unassignedStudents: 0 },
        }),
      });
    },
  ],
  ["GET", /^\/admin\/users\/([^/]+)$/, (_, [, id]) => ok(ADMIN_USERS.find((user) => user.id === id) ?? ADMIN_USERS[0])],
  ["GET", /^\/admin\/tracks$/, () => ok(ADMIN_TRACKS)],
  ["GET", /^\/admin\/tracks\/([^/]+)$/, (_, [, id]) => ok(ADMIN_TRACKS.find((track) => track.id === id) ?? ADMIN_TRACKS[0])],
  [
    "GET",
    /^\/admin\/cohorts$/,
    ({ query }) => ok(ADMIN_COHORTS.filter((cohort) => !query.get("status") || cohort.status === query.get("status"))),
  ],
  [
    "GET",
    /^\/admin\/cohorts\/([^/]+)$/,
    (_, [, id]) => ok(ADMIN_COHORTS.find((cohort) => cohort.id === id) ?? ADMIN_COHORTS[0]),
  ],
  [
    "GET",
    /^\/admin\/instructor-tracks$/,
    ({ query }) => ok(INSTRUCTOR_TRACKS.filter((row) => !query.get("cohortId") || row.cohortId === query.get("cohortId"))),
  ],
  [
    "GET",
    /^\/admin\/curriculums$/,
    ({ query }) =>
      ok(
        CURRICULA.filter(
          (curriculum) =>
            (!query.get("cohortId") || curriculum.cohortId === query.get("cohortId")) &&
            (!query.get("trackId") || curriculum.trackId === query.get("trackId")),
        ),
      ),
  ],
  ["GET", /^\/admin\/curriculums\/([^/]+)$/, (_, [, id]) => ok(CURRICULA.find((c) => c.id === id) ?? CURRICULA[0])],
  ["POST", /^\/admin\/users$/, ({ body }) => ok({ outcome: "invited", emailSent: true, user: { ...ADMIN_USERS[0], ...(body as object) } })],
];

