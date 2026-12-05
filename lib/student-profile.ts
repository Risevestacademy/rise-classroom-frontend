import * as React from "react";
import { queryOptions, useQueries, useQuery } from "@tanstack/react-query";

import { curriculumApis } from "@/features/curriculum/api";
import type {
  CurriculumModule,
  CurriculumRecord,
} from "@/features/curriculum/types";
import { adminQueries, type AdminUser } from "@/lib/admin";
import { api, type Envelope, type Paginated } from "@/lib/api";
import {
  isForStudent,
  isMentorshipWith,
  liveSessionQueries,
  nextOfEachSeries,
  stillAhead,
  toUpcomingSession,
  upcomingRange,
} from "@/lib/live-sessions";
import { mentorQueries } from "@/lib/mentors";
import { useCurrentMinute } from "@/lib/use-current-minute";

/**
 * The student profile id the per-student endpoints are keyed on.
 * PENDING-BACKEND: the admin user doesn't include it, so it's found in their
 * mentor's students, and students without a mentor have none.
 */
export function useStudentProfileId(student: AdminUser) {
  const mentorId = student.mentor?.id ?? "";
  const mentees = useQuery({
    ...mentorQueries.mentees(mentorId),
    enabled: mentorId.length > 0,
  });
  const profileId =
    mentees.data?.find((mentee) => mentee.user.id === student.id)
      ?.studentProfileId ?? "";

  return {
    profileId,
    isPending: mentorId.length > 0 && mentees.isPending,
    error: mentees.error,
  };
}

type LessonProgress = { lessonId: string; completed: boolean };

async function listCompletedLessons(studentProfileId: string) {
  const ids = new Set<string>();
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const { data } = await api.get<Envelope<Paginated<LessonProgress>>>(
      "/admin/progress",
      { query: { studentProfileId, completed: true, page, limit: 100 } },
    );
    for (const item of data.items) if (item.completed) ids.add(item.lessonId);
    totalPages = data.totalPages;
  }
  return ids;
}

/** The cohort's curriculum for the track, preferring a published one. */
async function findCurriculumId(cohortId: string, trackId: string) {
  const { data } = await api.get<Envelope<CurriculumRecord[]>>(
    "/admin/curriculums",
    { query: { cohortId, trackId } },
  );
  const record =
    data.find((item) => item.publishStatus === "PUBLISHED") ?? data[0];
  return record?.id ?? null;
}

export type EnrollmentAssignmentStatus =
  | "ASSIGNED"
  | "DRAFT"
  | "MISSED"
  | "ON_HOLD"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "CHANGES_REQUESTED"
  | "GRADED"
  | "REVIEWED";

/** One assignment on a student's enrollment, with how far they've got with it. */
export type EnrollmentAssignment = {
  assignmentId: string;
  assignmentName: string;
  linkedContent: { type: "TOPIC" | "LESSON"; name: string };
  dueAt: string | null;
  status: EnrollmentAssignmentStatus;
  /** Only once it's graded. */
  grade?: number;
};

async function listEnrollmentAssignments(enrollmentId: string) {
  const items: EnrollmentAssignment[] = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const { data } = await api.get<Envelope<Paginated<EnrollmentAssignment>>>(
      `/admin/enrollments/${enrollmentId}/assignments`,
      { query: { page, limit: 100 } },
    );
    items.push(...data.items);
    totalPages = data.totalPages;
  }
  return items;
}

export const studentProfileQueries = {
  assignments: (enrollmentId: string) =>
    queryOptions({
      queryKey: ["admin", "enrollment-assignments", enrollmentId] as const,
      queryFn: () => listEnrollmentAssignments(enrollmentId),
      enabled: enrollmentId.length > 0,
    }),

  completedLessons: (studentProfileId: string) =>
    queryOptions({
      queryKey: ["admin", "progress", studentProfileId] as const,
      queryFn: () => listCompletedLessons(studentProfileId),
      enabled: studentProfileId.length > 0,
    }),

  curriculumId: (cohortId: string, trackId: string) =>
    queryOptions({
      queryKey: ["admin", "student-curriculum", cohortId, trackId] as const,
      queryFn: () => findCurriculumId(cohortId, trackId),
      enabled: cohortId.length > 0 && trackId.length > 0,
      staleTime: 5 * 60_000,
    }),
};

export type ModuleProgress = {
  id: string;
  label: string;
  name: string;
  description: string;
  completed: number;
  total: number;
  /** Null when the student's progress can't be read, or there are no lessons. */
  progress: number | null;
};

export type StudentProgress = {
  overall: number | null;
  modules: ModuleProgress[];
};

export const lessonCount = (total: number) =>
  `${total} ${total === 1 ? "lesson" : "lessons"}`;

const percent = (completed: number, total: number) =>
  total === 0 ? null : Math.round((completed / total) * 100);

/**
 * Lessons completed out of each published module's lessons. Without
 * `completedLessons` the modules are listed with no progress.
 */
export function studentProgress(
  modules: CurriculumModule[],
  completedLessons?: Set<string>,
): StudentProgress {
  const published = modules.filter((module) => module.status === "PUBLISHED");
  const rows = published.map((module, index) => {
    const total = module.lessons.length;
    const completed = module.lessons.filter((lesson) =>
      completedLessons?.has(lesson.id),
    ).length;
    return {
      id: module.id,
      label: `Module ${index + 1}`,
      name: module.title,
      description: module.description,
      completed,
      total,
      progress: completedLessons ? percent(completed, total) : null,
    };
  });
  const sum = (key: "completed" | "total") =>
    rows.reduce((count, row) => count + row[key], 0);

  return {
    overall: completedLessons ? percent(sum("completed"), sum("total")) : null,
    modules: rows,
  };
}

/**
 * The student's progress through their first track's curriculum. The overall
 * figure and lesson counts are the API's for that enrollment. PENDING-BACKEND:
 * admins can't read which lessons a student has completed (`/admin/progress`
 * stays empty even for students with completed lessons), so the modules are
 * listed with their lesson counts but no progress.
 */
export function useStudentProgress(student: AdminUser) {
  const membership = student.studentProfile?.[0];
  const enrollment = membership?.enrollment?.[0];
  const cohortId = membership?.cohort?.id ?? "";
  const trackId = enrollment?.track?.id ?? "";

  const curriculum = useQuery(
    studentProfileQueries.curriculumId(cohortId, trackId),
  );
  const curriculumId = curriculum.data ?? "";
  const modules = useQuery({
    ...curriculumApis.admin.queries.modules(curriculumId),
    enabled: curriculumId.length > 0,
  });

  const isPending =
    (cohortId.length > 0 && trackId.length > 0 && curriculum.isPending) ||
    (curriculumId.length > 0 && modules.isPending);
  const lessons = enrollment?.progress ?? student.learningProgress ?? null;

  return {
    isPending,
    error: curriculum.error ?? modules.error,
    progress: isPending
      ? undefined
      : {
          ...studentProgress(modules.data ?? []),
          overall: lessons?.percentage ?? null,
          lessons,
        },
  };
}

export type AssignmentStatus =
  | "notSubmitted"
  | "submitted"
  | "awaitingGrading"
  | "changesRequested"
  | "graded"
  | "overdue";

/** A row on the student's Assignments tab. */
export type StudentAssignment = {
  id: string;
  title: string;
  kind: string;
  module: string;
  moduleName: string;
  dueAt: string | null;
  dueContext: string;
  status: AssignmentStatus;
  score?: number;
  outOf?: number;
  /** The assignment in its curriculum, when it's found there. */
  href?: string;
};

export function assignmentStatus(
  { status, dueAt }: Pick<EnrollmentAssignment, "status" | "dueAt">,
  now = Date.now(),
): AssignmentStatus {
  switch (status) {
    case "MISSED":
      return "overdue";
    case "SUBMITTED":
      return "submitted";
    case "ON_HOLD":
    case "UNDER_REVIEW":
      return "awaitingGrading";
    case "CHANGES_REQUESTED":
      return "changesRequested";
    case "GRADED":
    case "REVIEWED":
      return "graded";
    default:
      return dueAt && new Date(dueAt).getTime() < now ? "overdue" : "notSubmitted";
  }
}

/** Joins the enrollment's assignments with where they sit in the curriculum. */
export function toStudentAssignments(
  items: EnrollmentAssignment[],
  modules: CurriculumModule[],
  curriculumId: string | null,
  now = Date.now(),
): StudentAssignment[] {
  const published = modules.filter((module) => module.status === "PUBLISHED");
  return items.map((item) => {
    const index = published.findIndex((module) =>
      module.assignments.some((a) => a.id === item.assignmentId),
    );
    const trackModule = index === -1 ? undefined : published[index];
    const details = trackModule?.assignments.find(
      (a) => a.id === item.assignmentId,
    );
    const linked = item.linkedContent.type === "LESSON" ? "Lesson" : "Topic";
    return {
      id: item.assignmentId,
      title: item.assignmentName,
      kind: details ? `${details.type} · ${details.mode}` : "Assignment",
      module: trackModule ? `Module ${index + 1}` : linked,
      moduleName: trackModule?.title ?? item.linkedContent.name,
      dueAt: item.dueAt,
      dueContext: details?.afterLesson
        ? `After lesson ${details.afterLesson}`
        : item.linkedContent.type === "LESSON"
          ? item.linkedContent.name
          : "",
      status: assignmentStatus(item, now),
      score: item.grade,
      outOf: item.grade === undefined ? undefined : (details?.maxPoints ?? 100),
      href:
        curriculumId && trackModule
          ? `/admin/curriculum/${curriculumId}?${new URLSearchParams({
              tab: "assignments",
              assignment: item.assignmentId,
            })}`
          : undefined,
    };
  });
}

type EnrollmentScope = { enrollmentId: string; cohortId: string; trackId: string };

const enrollmentsOf = (student: AdminUser): EnrollmentScope[] =>
  (student.studentProfile ?? []).flatMap((membership) =>
    (membership.enrollment ?? []).flatMap((enrollment) =>
      enrollment.id
        ? [
            {
              enrollmentId: enrollment.id,
              cohortId: membership.cohort?.id ?? "",
              trackId: enrollment.track?.id ?? "",
            },
          ]
        : [],
    ),
  );

/** Every assignment on each of the student's enrollments. */
export function useStudentAssignments(student: AdminUser) {
  const enrollments = enrollmentsOf(student);
  const lists = useQueries({
    queries: enrollments.map((e) => studentProfileQueries.assignments(e.enrollmentId)),
  });
  const curricula = useQueries({
    queries: enrollments.map((e) =>
      studentProfileQueries.curriculumId(e.cohortId, e.trackId),
    ),
  });
  const moduleLists = useQueries({
    queries: curricula.map((curriculum) => ({
      ...curriculumApis.admin.queries.modules(curriculum.data ?? ""),
      enabled: Boolean(curriculum.data),
    })),
  });

  // A curriculum lookup without a cohort or track never runs, so it isn't waited on.
  const isPending =
    lists.some((query) => query.isPending) ||
    [...curricula, ...moduleLists].some((query) => query.isLoading);
  const error = lists.find((query) => query.error)?.error ?? null;

  return {
    isPending,
    error,
    assignments: isPending
      ? []
      : enrollments.flatMap((_, index) =>
          toStudentAssignments(
            lists[index].data ?? [],
            moduleLists[index].data ?? [],
            curricula[index].data ?? null,
          ),
        ),
  };
}

export type TrackDeadline = {
  id: string;
  title: string;
  dueAt: string;
  /** Whole days from today, counted in the viewer's time zone. */
  daysLeft: number;
};

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** Statuses where the student still has to hand the assignment in. */
const stillToHandIn = new Set<EnrollmentAssignmentStatus>([
  "ASSIGNED",
  "DRAFT",
  "CHANGES_REQUESTED",
]);

/**
 * The next published assignments due on the student's track, soonest first,
 * leaving out the ones in `handedIn`.
 */
export function upcomingTrackDeadlines(
  modules: CurriculumModule[],
  {
    now = new Date(),
    limit = 3,
    handedIn,
  }: { now?: Date; limit?: number; handedIn?: Set<string> } = {},
): TrackDeadline[] {
  // The API tree lists lesson assignments under the module too; keep each once.
  const byId = new Map<string, TrackDeadline>();
  for (const trackModule of modules) {
    if (trackModule.status !== "PUBLISHED") continue;
    for (const { id, title, dueAt, status } of trackModule.assignments) {
      if (status !== "PUBLISHED" || !dueAt || byId.has(id) || handedIn?.has(id))
        continue;
      if (new Date(dueAt).getTime() < now.getTime()) continue;
      const daysLeft = Math.round(
        (startOfDay(new Date(dueAt)) - startOfDay(now)) / 86_400_000,
      );
      byId.set(id, { id, title, dueAt, daysLeft });
    }
  }
  return [...byId.values()]
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    .slice(0, limit);
}

/** The student's next deadlines, from the same curriculum as their progress. */
export function useStudentDeadlines(student: AdminUser) {
  const membership = student.studentProfile?.[0];
  const cohortId = membership?.cohort?.id ?? "";
  const enrollment = membership?.enrollment?.[0];
  const trackId = enrollment?.track?.id ?? "";

  const curriculum = useQuery(
    studentProfileQueries.curriculumId(cohortId, trackId),
  );
  const curriculumId = curriculum.data ?? "";
  const modules = useQuery({
    ...curriculumApis.admin.queries.modules(curriculumId),
    enabled: curriculumId.length > 0,
  });
  const assignments = useQuery(
    studentProfileQueries.assignments(enrollment?.id ?? ""),
  );

  const isPending =
    (cohortId.length > 0 && trackId.length > 0 && curriculum.isPending) ||
    (curriculumId.length > 0 && modules.isPending) ||
    assignments.isLoading;
  // If the student's statuses can't load, every deadline still shows.
  const handedIn = new Set(
    (assignments.data ?? [])
      .filter((item) => !stillToHandIn.has(item.status))
      .map((item) => item.assignmentId),
  );

  return {
    isPending,
    error: curriculum.error ?? modules.error,
    deadlines: upcomingTrackDeadlines(modules.data ?? [], { handedIn }),
  };
}

export type ProgressTarget = {
  profileId: string;
  cohortId: string;
  trackId: string;
};

const unique = (values: string[]) => [...new Set(values.filter(Boolean))];

/**
 * Overall progress for several students, by profile id. A student is missing
 * from the map until everything their figure needs has loaded.
 */
export function useOverallProgress(targets: ProgressTarget[]) {
  const scopes = unique(targets.map((t) => `${t.cohortId}:${t.trackId}`));
  const curricula = useQueries({
    queries: scopes.map((scope) => {
      const [cohortId, trackId] = scope.split(":");
      return studentProfileQueries.curriculumId(cohortId, trackId);
    }),
  });
  const curriculumFor = new Map(
    scopes.map((scope, index) => [scope, curricula[index].data]),
  );

  const curriculumIds = unique(
    [...curriculumFor.values()].map((id) => id ?? ""),
  );
  const moduleLists = useQueries({
    queries: curriculumIds.map((id) => curriculumApis.admin.queries.modules(id)),
  });
  const modulesFor = new Map(
    curriculumIds.map((id, index) => [id, moduleLists[index].data]),
  );

  const profileIds = unique(targets.map((t) => t.profileId));
  const completed = useQueries({
    queries: profileIds.map((id) => studentProfileQueries.completedLessons(id)),
  });
  const completedFor = new Map(
    profileIds.map((id, index) => [id, completed[index].data]),
  );

  const progress = new Map<string, number | null>();
  for (const target of targets) {
    const curriculumId = curriculumFor.get(`${target.cohortId}:${target.trackId}`);
    const lessons = completedFor.get(target.profileId);
    if (curriculumId === undefined || !lessons) continue;
    const modules = curriculumId ? modulesFor.get(curriculumId) : [];
    if (!modules) continue;
    progress.set(target.profileId, studentProgress(modules, lessons).overall);
  }
  return progress;
}

/**
 * A student's sessions with their mentor. PENDING-BACKEND: who attended isn't
 * recorded, so only the sessions held so far are counted.
 */
/**
 * A mentor's job title. The mentor on a student record doesn't carry it, so
 * it comes from the mentor's own user record.
 */
export function useMentorJobTitle(mentor: AdminUser["mentor"]) {
  const user = useQuery({
    ...adminQueries.user(mentor?.id ?? ""),
    enabled: Boolean(mentor),
  });
  return user.data?.description || "--";
}

/** Sessions on the student's Overview before "View all". */
const VISIBLE_SESSIONS = 3;

/** The next sessions a student is invited to, each repeating one once. */
export function useStudentSessions(student: AdminUser) {
  const now = useCurrentMinute();
  // Fixed when the profile opens, so the query isn't refetched every minute.
  const [range] = React.useState(() => upcomingRange(Date.now()));
  const list = useQuery(liveSessionQueries.list(range));
  const memberships = student.studentProfile ?? [];
  const invitedTo = {
    cohortIds: new Set(memberships.flatMap((m) => (m.cohort ? [m.cohort.id] : []))),
    trackIds: new Set(
      memberships.flatMap((m) =>
        (m.enrollment ?? []).flatMap((e) => (e.track ? [e.track.id] : [])),
      ),
    ),
    mentor: student.mentor,
  };
  return {
    loading: list.isPending || now === null,
    failed: list.isError,
    items:
      now === null
        ? []
        : stillAhead(nextOfEachSeries(list.data ?? []), now)
            .filter((session) => isForStudent(session, invitedTo))
            .slice(0, VISIBLE_SESSIONS)
            .map((session) => toUpcomingSession(session, now)),
  };
}

/**
 * A student's sessions with their mentor. With the student's user id, it also
 * counts the held sessions they attended and missed; a session nobody joined
 * has no attendance, so it counts as neither.
 */
export function useMentorshipSessions(
  mentor: { id: string; mentorshipId: string } | null | undefined,
  studentUserId?: string,
) {
  const now = useCurrentMinute();
  const list = useQuery({
    ...liveSessionQueries.list({ mentorId: mentor?.id }),
    enabled: Boolean(mentor),
  });
  const sessions =
    mentor && list.data
      ? list.data.filter((session) => isMentorshipWith(session, mentor))
      : [];
  const held = sessions.filter((session) => session.status === "completed");
  const attendance = useQueries({
    queries: studentUserId
      ? held.map((session) => liveSessionQueries.attendance(session.id))
      : [],
  });
  const ran = attendance.filter((query) => (query.data?.length ?? 0) > 0);
  const attended = ran.filter((query) =>
    query.data!.some(
      (record) => record.userId === studentUserId && record.status === "PRESENT",
    ),
  ).length;
  const attendanceReady =
    Boolean(studentUserId) && attendance.every((query) => !query.isPending);

  return {
    loading: list.isPending || now === null,
    failed: list.isError,
    held: held.length,
    /** Null until it loads, or without a student to count for. */
    attended: attendanceReady ? attended : null,
    missed: attendanceReady ? ran.length - attended : null,
    upcoming:
      now === null
        ? []
        : stillAhead(sessions, now).map((session) =>
            toUpcomingSession(session, now),
          ),
  };
}
