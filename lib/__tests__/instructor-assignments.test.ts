import { describe, expect, it } from "vitest";

import type {
  AssignmentSubmission,
  CurriculumAssignment,
  SubmissionStatus,
} from "@/features/curriculum/types";
import {
  formatGrade,
  isTabKey,
  submissionRows,
} from "@/lib/instructor-assignments";

const item = {
  assignment: {
    id: "a1",
    title: "Landing page",
    submissionType: "LINK",
    dueAt: "2027-01-20T17:00:00.000Z",
    maxPoints: 10,
    status: "PUBLISHED",
  },
  module: { id: "m1", title: "HTML basics" },
  modulePosition: 2,
} as unknown as CurriculumAssignment;

const submission = (
  id: string,
  status: SubmissionStatus,
  submittedAt: string | null,
  extra: Partial<AssignmentSubmission> = {},
): AssignmentSubmission => ({
  id,
  studentName: `Student ${id}`,
  studentEmail: `${id}@example.com`,
  submittedAt,
  status,
  isLate: false,
  score: null,
  ...extra,
});

const groups = [
  {
    item,
    trackName: "Frontend",
    submissions: [
      submission("s1", "SUBMITTED", "2027-01-12T09:00:00.000Z"),
      submission("s2", "UNDER_REVIEW", "2027-01-10T09:00:00.000Z"),
      submission("s3", "GRADED", "2027-01-08T09:00:00.000Z", { score: 8 }),
      submission("s4", "CHANGES_REQUESTED", "2027-01-09T09:00:00.000Z"),
      submission("s5", "ASSIGNED", null),
      submission("s6", "MISSED", null),
    ],
  },
];

describe("submissionRows", () => {
  it("puts submitted and in-review work in To review, longest waiting first", () => {
    const rows = submissionRows(groups, "review");
    expect(rows.map((row) => row.key)).toEqual(["submission-s2", "submission-s1"]);
    expect(rows.map((row) => row.badge.label)).toEqual(["Under review", "Submitted"]);
  });

  it("files each status under its tab, and never lists work not handed in", () => {
    expect(submissionRows(groups, "changes").map((row) => row.key)).toEqual(["submission-s4"]);
    expect(submissionRows(groups, "reviewed").map((row) => row.key)).toEqual(["submission-s3"]);
    expect(submissionRows(groups, "missed").map((row) => row.key)).toEqual(["submission-s6"]);
    const everyTab = (["review", "changes", "reviewed", "missed"] as const).flatMap((tab) =>
      submissionRows(groups, tab).map((row) => row.key),
    );
    expect(everyTab).not.toContain("submission-s5");
  });

  it("describes the row and what opens the grading dialog", () => {
    const [graded] = submissionRows(groups, "reviewed");
    expect(graded).toMatchObject({
      title: "Landing page",
      student: "Student s3",
      context: "Frontend · Module 2",
      submitAs: "LINK",
      grade: "8/10",
      review: { moduleLabel: "Module 2 - HTML basics", submissionId: "s3" },
    });
  });
});

describe("helpers", () => {
  it("formats a grade out of its maximum", () => {
    expect(formatGrade(8, 10)).toBe("8/10");
    expect(formatGrade(8, 0)).toBe("8");
    expect(formatGrade(null, 10)).toBeNull();
  });

  it("knows its tabs", () => {
    expect(isTabKey("review")).toBe(true);
    expect(isTabKey("todo")).toBe(false);
  });
});
