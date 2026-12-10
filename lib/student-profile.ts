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
import {
  curriculumProgressQueries,
  progressForTargets,
  type EnrollmentCurriculumProgress,
  type ProgressTarget,
} from "@/lib/curriculum-progress";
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
  lessons: { id: string; title: string; completed: boolean }[];
};

export const lessonCount = (total: number) =>
  `${total} ${total === 1 ? "lesson" : "lessons"}`;

/** The modules of an enrollment's curricula, in the API's order. */
export function toModuleProgress(
  progress: EnrollmentCurriculumProgress,
): ModuleProgress[] {
  return progress.curricula
    .flatMap((curriculum) => curriculum.modules)
    .map((module, index) => ({
      id: module.id,
      label: `Module ${index + 1}`,
      name: module.title,
      description: module.description ?? "",
      completed: module.completedLessons,
      total: module.totalLessons,
      progress: module.percentage,
      lessons: module.lessons,
    }));
}

/** The student's progress through their first track's curriculum, module by module. */
export function useStudentProgress(student: AdminUser) {
  const enrollmentId = student.studentProfile?.[0]?.enrollment?.[0]?.id ?? "";
  const query = useQuery(curriculumProgressQueries.enrollment(enrollmentId));
  const data = query.data;

  return {
    isPending: enrollmentId.length > 0 && query.isPending,
    error: query.error,
    progress: data
      ? {
          overall: data.percentage,
          modules: toModuleProgress(data),
          lessons: {
            completedLessons: data.completedLessons,
            totalLessons: data.totalLessons,
            percentage: data.percentage ?? 0,
          },
        }
      : enrollmentId
        ? undefined
        : { overall: null, modules: [] as ModuleProgress[], lessons: null },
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
  /** The module it sits in, when it's found in the curriculum. */
  moduleId?: string;
  /** The lesson it's linked to, if any. */
  lessonId?: string;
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
      moduleId: trackModule?.id,
      lessonId: details?.afterLesson
        ? trackModule?.lessons?.[details.afterLesson - 1]?.id
        : undefined,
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

export type LearningItem =
  | { kind: "lesson"; id: string; title: string; number: number; completed: boolean }
  | { kind: "assignment"; id: string; assignment: StudentAssignment };

/** A module's lessons in order, each followed by the assignments linked to it, then the module's own assignments. */
export function moduleLearningItems(
  module: ModuleProgress,
  assignments: StudentAssignment[],
): LearningItem[] {
  const inModule = assignments.filter((a) => a.moduleId === module.id);
  const lessonIds = new Set(module.lessons.map((lesson) => lesson.id));
  const asItem = (assignment: StudentAssignment): LearningItem => ({
    kind: "assignment",
    id: assignment.id,
    assignment,
  });
  return [
    ...module.lessons.flatMap((lesson, index): LearningItem[] => [
      { kind: "lesson", id: lesson.id, title: lesson.title, number: index + 1, completed: lesson.completed },
      ...inModule.filter((a) => a.lessonId === lesson.id).map(asItem),
    ]),
    ...inModule.filter((a) => !a.lessonId || !lessonIds.has(a.lessonId)).map(asItem),
  ];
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

/**
 * Overall progress for several students, by profile id, counting only the
 * cohort and track each target names. A student is missing from the map until
 * the academy's progress has loaded.
 */
export function useOverallProgress(targets: ProgressTarget[]) {
  const query = useQuery({
    ...curriculumProgressQueries.students(),
    enabled: targets.length > 0,
  });
  return query.data ? progressForTargets(query.data, targets) : new Map<string, number | null>();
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
