import { describe, expect, it } from "vitest";

import type { WeeklyTask } from "@/lib/instructor";
import {
  closedModules,
  deliveryProgress,
  openLessons,
  publishedAssignments,
  recentActivity,
  relativeDay,
  timeAgo,
  upcomingItems,
  type CurriculumTree,
  type TreeAssignment,
  type TreeLesson,
  type TreeModule,
} from "@/lib/instructor-dashboard";
import type { LiveSession } from "@/lib/live-sessions";

const now = new Date(2027, 0, 15, 10, 0).getTime();
const hours = (n: number) => now + n * 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();

const assignment = (id: string, dueAt: number | null, publishStatus: TreeAssignment["publishStatus"] = "PUBLISHED"): TreeAssignment => ({
  id,
  title: `Assignment ${id}`,
  dueAt: dueAt === null ? null : iso(dueAt),
  publishStatus,
});

const lesson = (id: string, open = true, assignments: TreeAssignment[] = []): TreeLesson => ({
  id,
  title: `Lesson ${id}`,
  position: 0,
  publishStatus: "PUBLISHED",
  instructorUnlocked: open,
  assignments,
});

const topic = (
  id: string,
  position: number,
  state: "open" | "locked" | "draft",
  extra: Partial<TreeModule> = {},
): TreeModule => ({
  id,
  title: `Module ${id}`,
  position,
  publishStatus: state === "draft" ? "DRAFT" : "PUBLISHED",
  instructorUnlocked: state === "open",
  assignments: [],
  lessons: [],
  ...extra,
});

const tree = (topics: TreeModule[]): CurriculumTree => ({
  id: "c1",
  title: "Frontend 2027",
  trackId: "t1",
  cohortId: "co1",
  publishStatus: "PUBLISHED",
  topics,
});

describe("deliveryProgress", () => {
  it("counts the modules open to students and names the next one, in course order", () => {
    /* Out of order on purpose: position decides. */
    const progress = deliveryProgress(
      tree([topic("c", 3, "draft"), topic("a", 1, "open"), topic("b", 2, "locked")]),
    );
    expect(progress).toEqual({
      total: 3,
      open: 1,
      percent: 33,
      next: { title: "Module b", number: 2 },
    });
  });

  it("has nothing next once every module is open, and 0% with no modules", () => {
    expect(deliveryProgress(tree([topic("a", 1, "open")])).next).toBeNull();
    expect(deliveryProgress(tree([])).percent).toBe(0);
    expect(deliveryProgress(undefined).total).toBe(0);
  });
});

describe("module and lesson helpers", () => {
  const curriculum = tree([
    topic("a", 1, "open", {
      lessons: [lesson("l1", true, [assignment("on-lesson", null)]), lesson("l2", false)],
      assignments: [assignment("on-module", null), assignment("draft", null, "DRAFT")],
    }),
    topic("b", 2, "locked", { lessons: [lesson("l3", true)] }),
  ]);

  it("treats draft and locked modules as content still to come", () => {
    expect(closedModules([curriculum]).map((m) => m.id)).toEqual(["b"]);
  });

  it("only asks about questions on lessons students can open", () => {
    expect(openLessons([curriculum]).map((l) => l.id)).toEqual(["l1"]);
  });

  it("lists an assignment once when the tree has it under its module and its lesson", () => {
    const shared = assignment("shared", null);
    const duplicated = tree([
      topic("a", 1, "open", { assignments: [shared], lessons: [lesson("l1", true, [shared])] }),
    ]);
    expect(publishedAssignments(duplicated).map((a) => a.id)).toEqual(["shared"]);
  });

  it("finds published assignments on modules and on lessons", () => {
    expect(publishedAssignments(curriculum).map((a) => a.id).sort()).toEqual([
      "on-lesson",
      "on-module",
    ]);
  });
});

describe("upcomingItems", () => {
  const session = (id: string, start: number, status: LiveSession["status"] = "upcoming") =>
    ({ id, title: `Session ${id}`, status, startsAt: iso(start), trackName: "Frontend" }) as LiveSession;

  const curriculum = tree([
    topic("draft-one", 1, "draft"),
    topic("open-one", 2, "open", {
      assignments: [
        assignment("soon", hours(30)),
        assignment("later", hours(24 * 20)),
        assignment("past", hours(-5)),
      ],
    }),
  ]);

  const items = upcomingItems({
    sessions: [
      session("tomorrow", hours(26)),
      session("now", hours(-1), "live"),
      session("next-month", hours(24 * 40)),
      session("cancelled", hours(2), "cancelled"),
    ],
    trees: [curriculum],
    trackNames: new Map([["t1", "Frontend"]]),
    now,
    until: now + 7 * 86_400_000,
  });

  it("lists sessions and deadlines in the window, soonest first, then drafts", () => {
    expect(items.map((item) => item.key)).toEqual([
      "session-now",
      "session-tomorrow",
      "deadline-soon",
      "draft-draft-one",
    ]);
  });

  it("labels each by when it happens", () => {
    expect(items.map((item) => item.badge)).toEqual(["Live now", "Tomorrow", "Tomorrow", "Draft"]);
    expect(items[2]).toMatchObject({ kind: "Deadline", detail: expect.stringContaining("Frontend") });
  });
});

describe("recentActivity", () => {
  const task = (id: string, submittedAt: number | null, status: WeeklyTask["status"]): WeeklyTask => ({
    id,
    title: `Task ${id}`,
    dueDate: iso(now),
    status,
    isLate: false,
    submittedAt: submittedAt === null ? null : iso(submittedAt),
    student: { id: "p1", user: { id: "u1", name: "Kunle Ade", email: "k@example.com" } },
  });

  it("puts the latest work first, across assignments and weekly tasks", () => {
    const items = recentActivity({
      assignments: [
        {
          title: "Landing page",
          trackName: "Frontend",
          submissions: [
            { id: "s1", studentName: "Ngozi Eze", submittedAt: iso(hours(-2)), status: "SUBMITTED", isLate: true },
            { id: "s2", studentName: "Tobi Bello", submittedAt: null, status: "ASSIGNED", isLate: false },
            { id: "s3", studentName: "Ada Obi", submittedAt: iso(hours(-30)), status: "GRADED", isLate: false },
          ],
        },
      ],
      tasks: [task("t1", hours(-1), "SUBMITTED"), task("t2", null, "PENDING")],
      now,
    });

    expect(items.map((item) => item.key)).toEqual(["task-t1", "submission-s1", "submission-s3"]);
    expect(items[0]).toMatchObject({
      title: "Kunle Ade submitted weekly task “Task t1”",
      badge: "To review",
    });
    expect(items[1]).toMatchObject({
      title: "Ngozi Eze submitted “Landing page”",
      detail: "Frontend · Late · 2h ago",
    });
    expect(items[2].badge).toBe("Graded");
  });

  it("keeps to the limit", () => {
    const tasks = Array.from({ length: 10 }, (_, i) => task(`t${i}`, hours(-i - 1), "SUBMITTED"));
    expect(recentActivity({ assignments: [], tasks, now, limit: 6 })).toHaveLength(6);
  });
});

describe("time labels", () => {
  it("says today, tomorrow, or the date", () => {
    expect(relativeDay(hours(3), now)).toBe("Today");
    expect(relativeDay(hours(20), now)).toBe("Tomorrow");
    expect(relativeDay(hours(24 * 5), now)).toBe("Wed, Jan 20");
  });

  it("says how long ago", () => {
    expect(timeAgo(now - 5 * 60_000, now)).toBe("5m ago");
    expect(timeAgo(hours(-3), now)).toBe("3h ago");
    expect(timeAgo(hours(-50), now)).toBe("2d ago");
  });
});
