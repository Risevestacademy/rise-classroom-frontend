import { queryOptions } from "@tanstack/react-query";

import { api, type Envelope, type Paginated } from "@/lib/api";
import type { WeeklyTask } from "@/lib/instructor";

/** What a mentor fills in to give a mentee a weekly task. */
export type NewMenteeTask = {
  title: string;
  description?: string;
  dueDate: string;
};

export type TaskReview =
  | { decision: "APPROVE"; feedback?: string }
  | { decision: "REQUEST_CHANGES"; feedback: string };

/** A mentee's tasks, newest due date first. */
async function listMenteeTasks(studentProfileId: string) {
  const { data } = await api.get<Envelope<Paginated<WeeklyTask>>>(
    "/mentor/weekly-tasks",
    { query: { studentId: studentProfileId, limit: 100 } },
  );
  return [...data.items].sort((a, b) => b.dueDate.localeCompare(a.dueDate));
}

/**
 * The task goes to one student. A mentor only mentors within their own cohort
 * and track, so both come from the mentor's membership.
 */
export function createMenteeTask(
  scope: { cohortId: string; trackId: string; studentProfileId: string },
  task: NewMenteeTask,
) {
  return api.post("/mentor/weekly-tasks", {
    cohortId: scope.cohortId,
    trackId: scope.trackId,
    studentIds: [scope.studentProfileId],
    ...task,
  });
}

export function reviewMenteeTask(id: string, review: TaskReview) {
  return api.post(`/mentor/weekly-tasks/${id}/review`, review);
}

/** Only tasks that haven't been submitted or reviewed can be deleted. */
export function deleteMenteeTask(id: string) {
  return api.delete(`/mentor/weekly-tasks/${id}`);
}

export const canDeleteTask = (task: WeeklyTask) =>
  !task.submittedAt && task.status !== "SUBMITTED" && task.status !== "REVIEWED";

export const menteeTaskKeys = {
  list: (studentProfileId: string) =>
    ["mentor", "weekly-tasks", studentProfileId] as const,
};

export const menteeTaskQueries = {
  list: (studentProfileId: string) =>
    queryOptions({
      queryKey: menteeTaskKeys.list(studentProfileId),
      queryFn: () => listMenteeTasks(studentProfileId),
    }),
};
