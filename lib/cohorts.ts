import { queryOptions, type QueryClient } from "@tanstack/react-query";

import {
  adminKeys,
  createCohort,
  updateCohort,
  type AdminUser,
  type Cohort,
  type CohortStatus as ApiCohortStatus,
} from "@/lib/admin";
import { api, type Envelope, type Paginated } from "@/lib/api";
import { listMentees, type MentorStudent } from "@/lib/mentors";
import type { OnboardingStatus, UserStatus } from "@/lib/auth";
import type {
  CohortStatus,
  CohortSummary,
  Person,
  StudentStatus,
  TrackKey,
} from "@/app/admin/cohorts/cohort-data";

const DAY_MS = 24 * 60 * 60 * 1000;

type InstructorTrack = {
  id: string;
  instructorId: string;
  trackId: string;
  cohortId: string;
  instructor?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  track?: { id: string; name: string; status?: "ACTIVE" | "SUSPENDED" };
};

export type CohortTrack = {
  id: string;
  track: TrackKey;
  name: string;
  active: boolean;
  students: number;
  // PENDING-BACKEND: no per-student health or progress yet, so these stay 0.
  onTrack: number;
  atRisk: number;
  needsAttention: number;
  progress: number;
};

export type CohortStudent = Person & {
  id: string;
  track: string;
  trackIds: string[];
  accountStatus: UserStatus;
  onboardingStatus: OnboardingStatus;
  // PENDING-BACKEND: no student health or activity data yet.
  status: StudentStatus | null;
  lastActive: string;
  user: AdminUser;
};

export type CohortStaff = Person & {
  id: string;
  track: string;
  trackId: string;
  /** `null` when the user record couldn't be loaded. */
  accountStatus: UserStatus | null;
  /** Missing when the user record couldn't be loaded. */
  user?: AdminUser;
  /** `null` when it isn't known, as for mentors. */
  students: number | null;
  // PENDING-BACKEND: no activity data yet.
  lastActive: string;
};

export type CohortDetail = CohortSummary & {
  trackNames: string[];
  instructorsAndMentors: number;
  trackList: CohortTrack[];
  studentList: CohortStudent[];
  instructorList: CohortStaff[];
  mentorList: CohortStaff[];
};

/** The API has no "upcoming" status; an ongoing cohort that hasn't started yet is shown as upcoming. */
export function uiStatus(cohort: Cohort, now = new Date()): CohortStatus {
  if (cohort.status === "TERMINATED") return "terminated";
  if (cohort.status === "COMPLETED") return "completed";
  return new Date(cohort.startDate) > now ? "upcoming" : "active";
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function daysUntil(date: string, now = new Date()) {
  const ms = new Date(date).getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / DAY_MS));
}

/**
 * PENDING-BACKEND: completion is only listed per student, and the users list
 * has no student profile id to ask with, so progress is the share of the
 * cohort's time that has passed.
 */
export function timeProgress(cohort: Cohort, now = new Date()) {
  if (cohort.status === "COMPLETED") return 100;
  // A terminated cohort stops where it was when it was terminated.
  if (cohort.status === "TERMINATED") now = new Date(cohort.updatedAt);
  const start = new Date(cohort.startDate).getTime();
  const end = new Date(cohort.endDate).getTime();
  const current = now.getTime();
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(current) ||
    end <= start
  )
    return 0;
  const share = (current - start) / (end - start);
  return Math.round(Math.min(1, Math.max(0, share)) * 100);
}

const trackKeys: { key: TrackKey; pattern: RegExp }[] = [
  { key: "design", pattern: /design|ui|ux/i },
  { key: "frontend", pattern: /front/i },
  { key: "backend", pattern: /back/i },
  { key: "mobile", pattern: /mobile|android|ios/i },
];

/** "Spring" reads "Spring cohort"; a name that already says cohort stays as is. */
export function cohortLabel(name: string) {
  return /cohort/i.test(name) ? name : `${name} cohort`;
}

/** Picks the design colour set for a track by its name, cycling for unknown names. */
export function trackKeyFor(name: string, index = 0): TrackKey {
  return (
    trackKeys.find(({ pattern }) => pattern.test(name))?.key ??
    trackKeys[index % trackKeys.length].key
  );
}

function personFor(
  id: string,
  name: string,
  email: string,
  avatar?: string | null,
): Person {
  return { id, name, email, avatar };
}

function studentTracks(user: AdminUser, cohortId: string) {
  return (user.studentProfile ?? [])
    .filter((membership) => membership.cohort?.id === cohortId)
    .flatMap((membership) => membership.enrollment ?? [])
    .flatMap((enrollment) => (enrollment.track ? [enrollment.track] : []));
}

export function toCohortStudent(
  user: AdminUser,
  cohortId: string,
): CohortStudent {
  const tracks = studentTracks(user, cohortId);
  return {
    ...personFor(user.id, user.name, user.email, user.image),
    id: user.id,
    track: tracks.map((track) => track.name).join(", ") || "--",
    trackIds: tracks.map((track) => track.id),
    accountStatus: user.status,
    onboardingStatus: user.onboardingStatus,
    status: null,
    lastActive: "--",
    user,
  };
}

export async function listInstructorTracks(cohortId?: string) {
  const { data } = await api.get<Envelope<InstructorTrack[]>>(
    "/admin/instructor-tracks",
    { query: { cohortId } },
  );
  return data;
}

async function listUsersPage(
  query: { role: AdminUser["role"]; cohortId?: string },
  page: number,
) {
  const { data } = await api.get<Envelope<Paginated<AdminUser>>>(
    "/admin/users",
    { query: { ...query, page, limit: 100 } },
  );
  return data;
}

function listStudentsPage(cohortId: string | undefined, page: number) {
  return listUsersPage({ role: "STUDENT", cohortId }, page);
}

/** Every user with this role. Instructor-track records carry no role or status. */
async function listAllStaff(role: "INSTRUCTOR" | "MENTOR") {
  const first = await listUsersPage({ role }, 1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) =>
      listUsersPage({ role }, i + 2),
    ),
  );
  return [first, ...rest].flatMap((page) => page.items);
}

async function listAllStudents(cohortId?: string) {
  const first = await listStudentsPage(cohortId, 1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) =>
      listStudentsPage(cohortId, i + 2),
    ),
  );
  return [first, ...rest].flatMap((page) => page.items);
}

/** Tracks a cohort runs: any track with an instructor or an enrolled student. */
function cohortTrackNames(
  cohortId: string,
  assignments: InstructorTrack[],
  students: AdminUser[],
) {
  const tracks = new Map<string, { name: string; active: boolean }>();
  for (const assignment of assignments) {
    if (assignment.cohortId !== cohortId || !assignment.track) continue;
    tracks.set(assignment.track.id, {
      name: assignment.track.name,
      active: assignment.track.status !== "SUSPENDED",
    });
  }
  for (const student of students) {
    for (const track of studentTracks(student, cohortId)) {
      if (!tracks.has(track.id)) {
        tracks.set(track.id, { name: track.name, active: true });
      }
    }
  }
  return tracks;
}

function toSummary(
  cohort: Cohort,
  students: number,
  tracks: number,
): CohortSummary {
  return {
    id: cohort.id,
    name: cohort.name,
    status: uiStatus(cohort),
    startDate: formatDate(cohort.startDate),
    endDate: formatDate(cohort.endDate),
    students,
    tracks,
    progress: timeProgress(cohort),
    daysLeft: daysUntil(cohort.endDate),
    daysToStart: daysUntil(cohort.startDate),
  };
}

async function listCohortSummaries() {
  const [{ data: cohorts }, assignments] = await Promise.all([
    api.get<Envelope<Cohort[]>>("/admin/cohorts"),
    listInstructorTracks(),
  ]);

  return Promise.all(
    cohorts.map(async (cohort) => {
      // The first page is enough for the card: total gives the count and the
      // enrolments fill in tracks that have no instructor yet.
      const page = await listStudentsPage(cohort.id, 1);
      const tracks = cohortTrackNames(cohort.id, assignments, page.items);
      return toSummary(cohort, page.total, tracks.size);
    }),
  );
}

/** Ids of the tracks a cohort runs. */
async function listCohortTrackIds(cohortId: string) {
  const [assignments, students] = await Promise.all([
    listInstructorTracks(cohortId),
    listAllStudents(cohortId),
  ]);
  return Array.from(cohortTrackNames(cohortId, assignments, students).keys());
}

/* Ids of the tracks any cohort runs. A track missing from this list is new and has no one on it yet. */
async function listAssignedTrackIds() {
  const [assignments, students] = await Promise.all([
    listInstructorTracks(),
    listAllStudents(),
  ]);
  const ids = new Set<string>();
  for (const assignment of assignments) {
    if (assignment.track) ids.add(assignment.track.id);
  }
  for (const student of students) {
    for (const membership of student.studentProfile ?? []) {
      for (const enrollment of membership.enrollment ?? []) {
        if (enrollment.track) ids.add(enrollment.track.id);
      }
    }
  }
  return Array.from(ids);
}

/** Each mentor on the cohort's mentees, or null where the list failed. */
async function listCohortMentees(
  cohortId: string,
  assignments: InstructorTrack[],
  mentorIds: Set<string>,
) {
  const ids = new Set(
    assignments
      .filter((a) => a.cohortId === cohortId && mentorIds.has(a.instructorId))
      .map((a) => a.instructorId),
  );
  return new Map(
    await Promise.all(
      [...ids].map(
        async (mentorId) =>
          [mentorId, await listMentees(mentorId).catch(() => null)] as const,
      ),
    ),
  );
}

/** A mentor's mentees on one cohort track. */
function countMentees(
  mentees: MentorStudent[] | null | undefined,
  cohortId: string,
  trackId: string,
) {
  if (!mentees) return null;
  return mentees.filter(
    (mentee) =>
      mentee.cohort.id === cohortId &&
      mentee.enrollment.some((enrollment) => enrollment.track?.id === trackId),
  ).length;
}

async function getCohortDetail(id: string): Promise<CohortDetail> {
  const [{ data: cohort }, assignments, students, instructors, mentors] =
    await Promise.all([
      api.get<Envelope<Cohort>>(`/admin/cohorts/${id}`),
      listInstructorTracks(id),
      listAllStudents(id),
      // Only needed for statuses, roles and row actions, so a failure
      // shouldn't hide the page.
      listAllStaff("INSTRUCTOR").catch(() => [] as AdminUser[]),
      listAllStaff("MENTOR").catch(() => [] as AdminUser[]),
    ]);
  const staffUsers = new Map(
    [...instructors, ...mentors].map((user) => [user.id, user]),
  );
  const staffStatus = new Map(
    [...staffUsers].map(([userId, user]) => [userId, user.status]),
  );
  // Mentors are assigned to a cohort and track the same way instructors are.
  const mentorIds = new Set(mentors.map((user) => user.id));
  const menteesByMentor = await listCohortMentees(id, assignments, mentorIds);

  const tracks = cohortTrackNames(id, assignments, students);
  const studentsPerTrack = new Map<string, number>();
  for (const student of students) {
    for (const track of studentTracks(student, id)) {
      studentsPerTrack.set(track.id, (studentsPerTrack.get(track.id) ?? 0) + 1);
    }
  }

  const trackList = Array.from(tracks, ([trackId, track], index) => ({
    id: trackId,
    track: trackKeyFor(track.name, index),
    name: track.name,
    active: track.active,
    students: studentsPerTrack.get(trackId) ?? 0,
    onTrack: 0,
    atRisk: 0,
    needsAttention: 0,
    progress: 0,
  }));

  const studentList = students.map((student) =>
    toCohortStudent(student, id),
  );

  const staffList = assignments
    .filter((assignment) => assignment.cohortId === id)
    .map((assignment) => {
      const isMentor = mentorIds.has(assignment.instructorId);
      const person = assignment.instructor;
      const name = person
        ? `${person.firstName} ${person.lastName}`.trim()
        : isMentor
          ? "Unknown mentor"
          : "Unknown instructor";
      return {
        ...personFor(
          assignment.id,
          name,
          person?.email ?? "",
          staffUsers.get(assignment.instructorId)?.image,
        ),
        id: assignment.id,
        isMentor,
        track: assignment.track?.name ?? "--",
        trackId: assignment.trackId,
        accountStatus: staffStatus.get(assignment.instructorId) ?? null,
        user: staffUsers.get(assignment.instructorId),
        students: isMentor
          ? countMentees(
              menteesByMentor.get(assignment.instructorId),
              id,
              assignment.trackId,
            )
          : (studentsPerTrack.get(assignment.trackId) ?? 0),
        lastActive: "--",
      };
    });
  const instructorList = staffList.filter((row) => !row.isMentor);
  const mentorList = staffList.filter((row) => row.isMentor);

  return {
    ...toSummary(cohort, students.length, tracks.size),
    trackNames: trackList.map((track) => track.name),
    instructorsAndMentors: new Set(
      staffList.map((row) => row.email || row.id),
    ).size,
    trackList,
    studentList,
    instructorList,
    mentorList,
  };
}

export type CreateCohortFormInput = {
  name: string;
  /** PENDING-BACKEND: the API has no description field, so it isn't sent. */
  description: string;
  startDate: Date;
  endDate: Date;
  status: CohortStatus;
};

/** YYYY-MM-DD from a local date, as the API expects. */
function isoDate(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The API creates every cohort as ONGOING; "upcoming" and "active" come from
 * the start date, so only "completed" needs a follow-up update.
 */
export async function createCohortFromForm(input: CreateCohortFormInput) {
  const { data } = await createCohort({
    name: input.name,
    year: String(input.startDate.getFullYear()),
    startDate: isoDate(input.startDate),
    endDate: isoDate(input.endDate),
  });

  if (input.status === "completed") {
    await updateCohort(data.id, { status: apiStatus(input.status) });
  }

  return data;
}

/** Maps a screen status to the API's; upcoming and active are both ONGOING. */
function apiStatus(status: CohortStatus): ApiCohortStatus {
  if (status === "completed") return "COMPLETED";
  if (status === "terminated") return "TERMINATED";
  return "ONGOING";
}

/** DD/MM/YYYY from an API date, for the edit form. */
function formDate(value: string) {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
}

export function cohortFormValues(cohort: Cohort) {
  return {
    name: cohort.name,
    // PENDING-BACKEND: the API has no description field.
    description: "",
    startDate: formDate(cohort.startDate),
    endDate: formDate(cohort.endDate),
    status: uiStatus(cohort),
  };
}

/**
 * Upcoming and active both save as ONGOING; the start date decides which one
 * the cohort shows as.
 */
export function updateCohortFromForm(id: string, input: CreateCohortFormInput) {
  return updateCohort(id, {
    name: input.name,
    year: String(input.startDate.getFullYear()),
    startDate: isoDate(input.startDate),
    endDate: isoDate(input.endDate),
    status: apiStatus(input.status),
  });
}

/** Completes, terminates or reactivates a cohort. */
export function setCohortStatus(id: string, status: CohortStatus) {
  return updateCohort(id, { status: apiStatus(status) });
}

export const cohortKeys = {
  all: adminKeys.allCohorts,
  summaries: () => [...adminKeys.allCohorts(), "summaries"] as const,
  detail: (id: string) => [...adminKeys.allCohorts(), "overview", id] as const,
  trackIds: (id: string) =>
    [...adminKeys.allCohorts(), "track-ids", id] as const,
  assignedTrackIds: () =>
    [...adminKeys.allCohorts(), "assigned-track-ids"] as const,
};

export const cohortQueries = {
  summaries: () =>
    queryOptions({
      queryKey: cohortKeys.summaries(),
      queryFn: listCohortSummaries,
      // Changes made here are written into the cache, so it rarely needs asking again.
      staleTime: 5 * 60_000,
    }),

  detail: (id: string) =>
    queryOptions({
      queryKey: cohortKeys.detail(id),
      queryFn: () => getCohortDetail(id),
    }),

  trackIds: (id: string) =>
    queryOptions({
      queryKey: cohortKeys.trackIds(id),
      queryFn: () => listCohortTrackIds(id),
    }),

  assignedTrackIds: () =>
    queryOptions({
      queryKey: cohortKeys.assignedTrackIds(),
      queryFn: listAssignedTrackIds,
    }),
};

const apiStatuses = new Set<unknown>(["ONGOING", "COMPLETED", "TERMINATED"]);

/** The cohort lists filtered by status, e.g. ongoing ones for invites. */
const isFilteredCohortList = ({ queryKey }: { queryKey: readonly unknown[] }) =>
  queryKey[0] === "admin" &&
  queryKey[1] === "cohorts" &&
  queryKey.length === 3 &&
  apiStatuses.has(queryKey[2]);

/**
 * Writes a cohort the API just saved into every cached view of it. Status and
 * dates don't change who is on the cohort, so its people lists (the costly part
 * of the cohort page) are kept rather than loaded again.
 */
export function cacheCohortUpdate(queryClient: QueryClient, cohort: Cohort) {
  const replace = (list: Cohort[] | undefined) =>
    list?.map((item) => (item.id === cohort.id ? cohort : item));
  const resummarize = <T extends CohortSummary>(summary: T): T => ({
    ...summary,
    ...toSummary(cohort, summary.students, summary.tracks),
  });

  queryClient.setQueryData(adminKeys.cohort(cohort.id), cohort);
  queryClient.setQueryData(adminKeys.cohorts(), replace);
  queryClient.setQueryData<CohortSummary[]>(cohortKeys.summaries(), (list) =>
    list?.map((item) => (item.id === cohort.id ? resummarize(item) : item)),
  );
  queryClient.setQueryData<CohortDetail>(cohortKeys.detail(cohort.id), (detail) =>
    detail && resummarize(detail),
  );
  queryClient.invalidateQueries({ predicate: isFilteredCohortList });
  queryClient.invalidateQueries({ queryKey: ["admin", "attention", cohort.id] });
}

/** After adding a cohort: only the lists change, not any cohort's people. */
export function refreshCohortLists(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: adminKeys.cohorts(), exact: true });
  queryClient.invalidateQueries({ queryKey: cohortKeys.summaries() });
  queryClient.invalidateQueries({ predicate: isFilteredCohortList });
}
