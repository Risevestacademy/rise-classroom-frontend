import { describe, expect, it } from "vitest";

import type { WeeklyTask } from "@/lib/instructor";
import { canDeleteTask, createMenteeTask } from "@/lib/mentor-tasks";
import { envelope, mockApi } from "@/test/utils";

describe("createMenteeTask", () => {
  it("gives the task to one student in the mentor's cohort and track", async () => {
    const api = mockApi({ "POST /mentor/weekly-tasks": envelope({ assigned: 1, tasks: [] }) });

    await createMenteeTask(
      { cohortId: "c1", trackId: "t1", studentProfileId: "sp1" },
      { title: "Build the nav", dueDate: "2026-12-10T17:00:00.000Z" },
    );

    expect(api.bodies("POST /mentor/weekly-tasks")).toEqual([
      {
        cohortId: "c1",
        trackId: "t1",
        studentIds: ["sp1"],
        title: "Build the nav",
        dueDate: "2026-12-10T17:00:00.000Z",
      },
    ]);
  });
});

describe("canDeleteTask", () => {
  const task = (changes: Partial<WeeklyTask>): WeeklyTask => ({
    id: "t",
    title: "T",
    dueDate: "2026-12-10T17:00:00.000Z",
    status: "PENDING",
    isLate: false,
    ...changes,
  });

  it("only allows tasks that haven't been submitted or reviewed", () => {
    expect(canDeleteTask(task({ status: "PENDING" }))).toBe(true);
    expect(canDeleteTask(task({ status: "OVERDUE" }))).toBe(true);
    expect(canDeleteTask(task({ status: "SUBMITTED" }))).toBe(false);
    expect(canDeleteTask(task({ status: "REVIEWED" }))).toBe(false);
    // Sent back for changes: in progress again, but it was submitted once.
    expect(
      canDeleteTask(task({ status: "IN_PROGRESS", submittedAt: "2026-12-09T10:00:00.000Z" })),
    ).toBe(false);
  });
});
