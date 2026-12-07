import { queryOptions, useQuery } from "@tanstack/react-query";

import { api, type Envelope, type Paginated } from "@/lib/api";

type Totals = {
  totalLessons: number;
  completedLessons: number;
  /** Null when there are no published lessons to count. */
  percentage: number | null;
};

export type EnrollmentProgress = Totals & {
  enrollmentId: string;
  studentProfileId: string;
  cohort: { id: string; name: string };
  track: { id: string; name: string };
};

/** A student's lessons completed across their enrollments. */
export type StudentCurriculumProgress = Totals & {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  enrollments: EnrollmentProgress[];
};

export type ModuleStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "NO_LESSONS";

export type ModuleProgressRecord = Totals & {
  id: string;
  title: string;
  description: string | null;
  position: number;
  status: ModuleStatus;
  lessons: { id: string; title: string; position: number | null; completed: boolean }[];
};

/** One enrollment's progress through its published curricula, module by module. */
export type EnrollmentCurriculumProgress = Totals & {
  enrollmentId: string;
  studentProfileId: string;
  cohortId: string;
  trackId: string;
  curricula: (Totals & { id: string; title: string; modules: ModuleProgressRecord[] })[];
};

export type ProgressScope = { cohortId?: string; trackId?: string };

export async function listStudentProgress({ cohortId, trackId }: ProgressScope) {
  const items: StudentCurriculumProgress[] = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const { data } = await api.get<Envelope<Paginated<StudentCurriculumProgress>>>(
      "/admin/students/curriculum-progress",
      { query: { cohortId, trackId, page, limit: 100 } },
    );
    items.push(...data.items);
    totalPages = data.totalPages;
  }
  return items;
}

async function getEnrollmentProgress(enrollmentId: string) {
  const { data } = await api.get<Envelope<EnrollmentCurriculumProgress>>(
    `/admin/enrollments/${enrollmentId}/curriculum-progress`,
  );
  return data;
}

export const curriculumProgressQueries = {
  /** Every student in the scope; with no scope, every student in the academy. */
  students: (scope: ProgressScope = {}) =>
    queryOptions({
      queryKey: [
        "admin",
        "curriculum-progress",
        "students",
        scope.cohortId ?? "",
        scope.trackId ?? "",
      ] as const,
      queryFn: () => listStudentProgress(scope),
      staleTime: 60_000,
    }),

  enrollment: (enrollmentId: string) =>
    queryOptions({
      queryKey: ["admin", "curriculum-progress", "enrollment", enrollmentId] as const,
      queryFn: () => getEnrollmentProgress(enrollmentId),
      enabled: enrollmentId.length > 0,
      staleTime: 60_000,
    }),
};

/** The students' enrollments, narrowed to a cohort and track when given. */
export function enrollmentsIn(
  rows: readonly StudentCurriculumProgress[],
  { cohortId, trackId }: ProgressScope = {},
) {
  return rows.flatMap((row) =>
    row.enrollments.filter(
      (enrollment) =>
        (!cohortId || enrollment.cohort.id === cohortId) &&
        (!trackId || enrollment.track.id === trackId),
    ),
  );
}

/**
 * The average of the enrollments' percentages, each counting the same.
 * Enrollments with nothing to count are left out; null when none are left.
 */
export function averagePercentage(enrollments: readonly Totals[]) {
  const known = enrollments.flatMap((e) => (e.percentage === null ? [] : [e.percentage]));
  if (known.length === 0) return null;
  return Math.round(known.reduce((sum, value) => sum + value, 0) / known.length);
}

/**
 * A cohort's average progress, overall and per track: a number once loaded
 * (0 with nothing to count), null while loading and undefined if it failed.
 */
export function useCohortProgress(cohortId: string) {
  const query = useQuery(curriculumProgressQueries.students({ cohortId }));
  const enrollments = query.data ? enrollmentsIn(query.data, { cohortId }) : null;
  const average = (trackId?: string) => {
    if (!enrollments) return query.isError ? undefined : null;
    const counted = trackId
      ? enrollments.filter((enrollment) => enrollment.track.id === trackId)
      : enrollments;
    return averagePercentage(counted) ?? 0;
  };
  return { overall: average(), track: average };
}

/** A student enrollment to count: the student's profile, cohort and track. */
export type ProgressTarget = {
  profileId: string;
  cohortId: string;
  trackId: string;
};

/**
 * Each profile's lessons completed out of all lessons on its targets, so a
 * bigger track counts for more. Null when there are no lessons to count.
 */
export function progressForTargets(
  rows: readonly StudentCurriculumProgress[],
  targets: readonly ProgressTarget[],
) {
  const wanted = new Set(targets.map((t) => `${t.profileId}:${t.cohortId}:${t.trackId}`));
  const totals = new Map<string, { done: number; total: number }>(
    targets.map((t) => [t.profileId, { done: 0, total: 0 }]),
  );
  for (const e of enrollmentsIn(rows)) {
    if (!wanted.has(`${e.studentProfileId}:${e.cohort.id}:${e.track.id}`)) continue;
    const sum = totals.get(e.studentProfileId)!;
    sum.done += e.completedLessons;
    sum.total += e.totalLessons;
  }
  return new Map(
    [...totals].map(([profileId, { done, total }]) => [
      profileId,
      total === 0 ? null : Math.round((done / total) * 100),
    ]),
  );
}
