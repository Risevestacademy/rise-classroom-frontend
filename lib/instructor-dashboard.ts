/*
 * The instructor dashboard's data: each curriculum's tree (its modules,
 * lessons and assignments), unread student questions, and the plain
 * functions that turn those, live sessions and submissions into what the
 * dashboard shows.
 */

import { queryOptions } from "@tanstack/react-query";

import { api, type Envelope, type Paginated } from "@/lib/api";
import type { SubmissionStatus } from "@/features/curriculum/types";
import type { WeeklyTask } from "@/lib/instructor";
import type { LiveSession } from "@/lib/live-sessions";

type PublishStatus = "DRAFT" | "PUBLISHED";

/* Only the fields the dashboard reads. */
export type TreeAssignment = {
  id: string;
  title: string;
  dueAt: string | null;
  publishStatus: PublishStatus;
};

export type TreeLesson = {
  id: string;
  title: string;
  position: number;
  publishStatus: PublishStatus;
  instructorUnlocked: boolean;
  assignments: TreeAssignment[];
};

export type TreeModule = {
  id: string;
  title: string;
  position: number;
  publishStatus: PublishStatus;
  instructorUnlocked: boolean;
  assignments: TreeAssignment[];
  lessons: TreeLesson[];
};

/* GET /instructor/curriculums: one per track and cohort the instructor teaches. */
export type CurriculumSummary = {
  id: string;
  title: string;
  trackId: string;
  cohortId: string;
  publishStatus: PublishStatus;
};

/* GET /instructor/curriculums/{id}/tree */
export type CurriculumTree = CurriculumSummary & { topics: TreeModule[] };

async function listCurricula() {
  const { data } = await api.get<Envelope<CurriculumSummary[]>>("/instructor/curriculums");
  return data;
}

async function getCurriculumTree(id: string) {
  const { data } = await api.get<Envelope<CurriculumTree>>(`/instructor/curriculums/${id}/tree`);
  return { ...data, topics: data.topics ?? [] };
}

/* Unread notes students left on a lesson: their questions. Only the count is read. */
async function countUnreadNotes(lessonId: string) {
  const { data } = await api.get<Envelope<Paginated<unknown>>>(
    `/instructor/lessons/${lessonId}/notes`,
    { query: { readStatus: "UNREAD", page: 1, limit: 1 } },
  );
  return data.total;
}

export const instructorDashboardKeys = {
  curricula: () => ["instructor", "dashboard", "curricula"] as const,
  tree: (id: string) => ["instructor", "dashboard", "curriculum-tree", id] as const,
  unreadNotes: (lessonId: string) => ["instructor", "dashboard", "unread-notes", lessonId] as const,
};

export const instructorDashboardQueries = {
  curricula: () =>
    queryOptions({ queryKey: instructorDashboardKeys.curricula(), queryFn: listCurricula }),
  tree: (id: string) =>
    queryOptions({
      queryKey: instructorDashboardKeys.tree(id),
      queryFn: () => getCurriculumTree(id),
    }),
  unreadNotes: (lessonId: string) =>
    queryOptions({
      queryKey: instructorDashboardKeys.unreadNotes(lessonId),
      queryFn: () => countUnreadNotes(lessonId),
    }),
};

/* ------------------------------------------------------------ modules */

const byPosition = <T extends { position: number }>(items: T[]) =>
  [...items].sort((a, b) => a.position - b.position);

/* A module students can open: published, and unlocked by the instructor. */
export const isOpen = (module: Pick<TreeModule, "publishStatus" | "instructorUnlocked">) =>
  module.publishStatus === "PUBLISHED" && module.instructorUnlocked;

/*
 * How far a curriculum has been delivered: the share of its modules open to
 * students, and the next module to open, in course order.
 */
export function deliveryProgress(tree: Pick<CurriculumTree, "topics"> | undefined) {
  const modules = byPosition(tree?.topics ?? []);
  const open = modules.filter(isOpen).length;
  const next = modules.find((module) => !isOpen(module));
  return {
    total: modules.length,
    open,
    percent: modules.length === 0 ? 0 : Math.round((open / modules.length) * 100),
    next: next ? { title: next.title, number: modules.indexOf(next) + 1 } : null,
  };
}

/* Modules students can't open yet, as a draft or still locked. */
export const closedModules = (trees: Pick<CurriculumTree, "topics">[]) =>
  trees.flatMap((tree) => tree.topics.filter((module) => !isOpen(module)));

/* Lessons students can open, and so ask questions on. */
export const openLessons = (trees: Pick<CurriculumTree, "topics">[]) =>
  trees.flatMap((tree) =>
    tree.topics
      .filter(isOpen)
      .flatMap((module) =>
        module.lessons.filter(
          (lesson) => lesson.publishStatus === "PUBLISHED" && lesson.instructorUnlocked,
        ),
      ),
  );

/*
 * Every published assignment, on a module or on one of its lessons, once
 * each. The tree can list a lesson's assignment under its module as well.
 */
export function publishedAssignments(tree: Pick<CurriculumTree, "topics">) {
  const byId = new Map<string, TreeAssignment>();
  for (const topic of tree.topics) {
    for (const assignment of [
      ...topic.assignments,
      ...topic.lessons.flatMap((lesson) => lesson.assignments),
    ]) {
      if (assignment.publishStatus === "PUBLISHED") byId.set(assignment.id, assignment);
    }
  }
  return [...byId.values()];
}

/* ------------------------------------------------------------ upcoming */

export type UpcomingItem = {
  key: string;
  kind: "Live session" | "Deadline" | "To publish";
  title: string;
  detail: string;
  badge: string;
  tone: "error" | "warning" | "info";
  /* When it happens; null for content waiting to be published. */
  at: number | null;
};

const dayFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

const startOfDay = (ms: number) => {
  const day = new Date(ms);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
};

/* "Today", "Tomorrow", or "Fri, Jan 15". */
export function relativeDay(at: number, now: number) {
  const days = Math.round((startOfDay(at) - startOfDay(now)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return dayFormat.format(at);
}

/*
 * What needs the instructor before `until`: live sessions they're in, due
 * dates on published assignments, and modules still to publish. Dated items
 * come first, soonest first.
 */
export function upcomingItems({
  sessions,
  trees,
  trackNames,
  now,
  until,
}: {
  sessions: LiveSession[];
  trees: CurriculumTree[];
  trackNames: Map<string, string>;
  now: number;
  until: number;
}): UpcomingItem[] {
  const inWindow = (at: number) => at >= now && at <= until;

  const live = sessions
    .filter((session) => session.status === "live" || session.status === "upcoming")
    .map((session) => ({ session, at: Date.parse(session.startsAt) }))
    .filter(({ session, at }) => session.status === "live" || inWindow(at))
    .map(({ session, at }): UpcomingItem => ({
      key: `session-${session.id}`,
      kind: "Live session",
      title: session.title,
      detail: [session.trackName, timeFormat.format(at)].filter(Boolean).join(" · "),
      badge: session.status === "live" ? "Live now" : relativeDay(at, now),
      tone: "error",
      at,
    }));

  const deadlines = trees.flatMap((tree) =>
    publishedAssignments(tree)
      .filter((assignment) => assignment.dueAt && inWindow(Date.parse(assignment.dueAt)))
      .map((assignment): UpcomingItem => {
        const at = Date.parse(assignment.dueAt!);
        return {
          key: `deadline-${assignment.id}`,
          kind: "Deadline",
          title: assignment.title,
          detail: [trackNames.get(tree.trackId), `Due ${timeFormat.format(at)}`]
            .filter(Boolean)
            .join(" · "),
          badge: relativeDay(at, now),
          tone: "warning",
          at,
        };
      }),
  );

  const toPublish = trees.flatMap((tree) =>
    byPosition(tree.topics)
      .filter((module) => module.publishStatus === "DRAFT")
      .map((module): UpcomingItem => ({
        key: `draft-${module.id}`,
        kind: "To publish",
        title: module.title,
        detail: [trackNames.get(tree.trackId), tree.title].filter(Boolean).join(" · "),
        badge: "Draft",
        tone: "info",
        at: null,
      })),
  );

  const dated = [...live, ...deadlines].sort((a, b) => a.at! - b.at!);
  return [...dated, ...toPublish];
}

/* ------------------------------------------------------ recent activity */

export type AssignmentSubmissionRow = {
  id: string;
  studentName: string;
  submittedAt: string | null;
  status: SubmissionStatus;
  isLate: boolean;
};

export type ActivityItem = {
  key: string;
  title: string;
  detail: string;
  badge: string;
  tone: "warning" | "success" | "info" | "error";
  at: number;
};

/* What a submission's status reads as, and its colour. */
const submissionBadges: Partial<Record<SubmissionStatus, Pick<ActivityItem, "badge" | "tone">>> = {
  SUBMITTED: { badge: "To review", tone: "warning" },
  UNDER_REVIEW: { badge: "In review", tone: "info" },
  CHANGES_REQUESTED: { badge: "Changes requested", tone: "error" },
  GRADED: { badge: "Graded", tone: "success" },
  REVIEWED: { badge: "Reviewed", tone: "success" },
};

/* Submissions waiting on the instructor: handed in, or being reviewed. */
export const awaitsReview = (status: SubmissionStatus) =>
  status === "SUBMITTED" || status === "UNDER_REVIEW";

/* "5m ago", "3h ago", "2d ago". */
export function timeAgo(at: number, now: number) {
  const minutes = Math.max(0, Math.round((now - at) / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

/* The latest work students handed in, on assignments and weekly tasks, newest first. */
export function recentActivity({
  assignments,
  tasks,
  now,
  limit = 6,
}: {
  assignments: { title: string; trackName?: string; submissions: AssignmentSubmissionRow[] }[];
  tasks: WeeklyTask[];
  now: number;
  limit?: number;
}): ActivityItem[] {
  const fromAssignments = assignments.flatMap(({ title, trackName, submissions }) =>
    submissions
      .filter((submission) => submission.submittedAt && submissionBadges[submission.status])
      .map((submission): ActivityItem => {
        const at = Date.parse(submission.submittedAt!);
        return {
          key: `submission-${submission.id}`,
          title: `${submission.studentName} submitted “${title}”`,
          detail: [trackName, submission.isLate ? "Late" : null, timeAgo(at, now)]
            .filter(Boolean)
            .join(" · "),
          ...submissionBadges[submission.status]!,
          at,
        };
      }),
  );

  const fromTasks = tasks
    .filter((task) => task.submittedAt && (task.status === "SUBMITTED" || task.status === "REVIEWED"))
    .map((task): ActivityItem => {
      const at = Date.parse(task.submittedAt!);
      const who = task.student?.user?.name ?? "A student";
      return {
        key: `task-${task.id}`,
        title: `${who} submitted weekly task “${task.title}”`,
        detail: [task.isLate ? "Late" : null, timeAgo(at, now)].filter(Boolean).join(" · "),
        ...(task.status === "SUBMITTED"
          ? { badge: "To review", tone: "warning" as const }
          : { badge: "Reviewed", tone: "success" as const }),
        at,
      };
    });

  return [...fromAssignments, ...fromTasks].sort((a, b) => b.at - a.at).slice(0, limit);
}
