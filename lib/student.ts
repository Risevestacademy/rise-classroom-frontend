import { queryOptions } from "@tanstack/react-query";

import { api, type Envelope, type Paginated } from "@/lib/api";
import type { WeeklyTask, WeeklyTaskStatus } from "@/lib/instructor";

/** One track the student is enrolled on, with how far through it they are. */
export type TrackProgress = {
  enrollmentId: string;
  status: "ENROLLED";
  enrolledAt: string;
  track: { id: string; name: string; description: string };
  progress: {
    completedLessons: number;
    totalLessons: number;
    percentage: number;
  };
  currentTopic: { id: string; title: string; position?: number } | null;
  currentLesson: { id: string; title: string; position?: number | null } | null;
  trackComplete: boolean;
};

export type StudentWeeklyTaskFilters = {
  status?: WeeklyTaskStatus;
  /** `"current"` limits the list to this week. */
  week?: string;
  page?: number;
  limit?: number;
};

async function getMyProgress() {
  const { data } = await api.get<Envelope<TrackProgress[]>>(
    "/student/me/progress"
  );

  return data;
}

async function listMyWeeklyTasks(filters: StudentWeeklyTaskFilters = {}) {
  const { data } = await api.get<Envelope<Paginated<WeeklyTask>>>(
    "/student/weekly-tasks",
    { query: filters }
  );

  return data;
}

/* Weekly tasks come from an instructor or the student's mentor, and live on the Assignments page. */
export function taskHref(taskId: string) {
  return `/student/assignments/tasks/${taskId}`;
}

async function getMyWeeklyTask(taskId: string) {
  const { data } = await api.get<Envelope<WeeklyTask>>(
    `/student/weekly-tasks/${taskId}`
  );

  return data;
}

/** Moves a PENDING task to IN_PROGRESS. */
export async function startWeeklyTask(taskId: string) {
  const { data } = await api.post<Envelope<WeeklyTask>>(
    `/student/weekly-tasks/${taskId}/start`
  );

  return data;
}

/** Hands in the link. Until the task is reviewed, submitting again replaces it. */
export async function submitWeeklyTask(taskId: string, submissionLink: string) {
  const { data } = await api.post<Envelope<WeeklyTask>>(
    `/student/weekly-tasks/${taskId}/submit`,
    { submissionLink }
  );

  return data;
}

/* Every list and single task sits under this prefix, so one invalidate refreshes them all. */
export const studentWeeklyTaskKeys = {
  all: ["student", "weekly-tasks"] as const,
  task: (taskId: string) => ["student", "weekly-tasks", "task", taskId] as const,
};

export const studentQueries = {
  progress: () =>
    queryOptions({
      queryKey: ["student", "progress"] as const,
      queryFn: getMyProgress,
      // The curriculum waits on this, so it's kept as long as the curriculum is.
      staleTime: 5 * 60_000,
      gcTime: 30 * 60_000,
    }),

  weeklyTasks: (filters: StudentWeeklyTaskFilters = {}) =>
    queryOptions({
      queryKey: [...studentWeeklyTaskKeys.all, filters] as const,
      queryFn: () => listMyWeeklyTasks(filters),
    }),

  weeklyTask: (taskId: string) =>
    queryOptions({
      queryKey: studentWeeklyTaskKeys.task(taskId),
      queryFn: () => getMyWeeklyTask(taskId),
    }),
};
