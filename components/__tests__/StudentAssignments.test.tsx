import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";

import { AssignmentsTab } from "@/components/student-profile/AssignmentsTab";
import type { CurriculumModule, ModuleAssignment } from "@/features/curriculum/types";
import type { AdminUser } from "@/lib/admin";
import {
  assignmentStatus,
  toStudentAssignments,
  upcomingTrackDeadlines,
  type EnrollmentAssignment,
} from "@/lib/student-profile";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

const NOW = new Date("2026-11-10T12:00:00.000Z").getTime();

const item = (
  assignmentId: string,
  overrides: Partial<EnrollmentAssignment> = {},
): EnrollmentAssignment => ({
  assignmentId,
  assignmentName: `Assignment ${assignmentId}`,
  linkedContent: { type: "LESSON", name: "Colour theory" },
  dueAt: "2026-11-20T00:00:00.000Z",
  status: "ASSIGNED",
  ...overrides,
});

const trackModule = (
  id: string,
  assignments: Partial<ModuleAssignment>[],
  status: CurriculumModule["status"] = "PUBLISHED",
) =>
  ({
    id,
    title: `Topic ${id}`,
    status,
    assignments: assignments.map((assignment) => ({
      type: "Project",
      mode: "Individual",
      afterLesson: null,
      maxPoints: 100,
      status: "PUBLISHED",
      dueAt: null,
      ...assignment,
    })),
  }) as unknown as CurriculumModule;

describe("assignmentStatus", () => {
  it.each([
    ["ASSIGNED", "2026-11-20T00:00:00.000Z", "notSubmitted"],
    ["ASSIGNED", "2026-11-01T00:00:00.000Z", "overdue"],
    ["DRAFT", null, "notSubmitted"],
    ["MISSED", null, "overdue"],
    ["SUBMITTED", null, "submitted"],
    ["UNDER_REVIEW", null, "awaitingGrading"],
    ["ON_HOLD", null, "awaitingGrading"],
    ["CHANGES_REQUESTED", null, "changesRequested"],
    ["GRADED", null, "graded"],
    ["REVIEWED", null, "graded"],
  ] as const)("maps %s due %s to %s", (status, dueAt, expected) => {
    expect(assignmentStatus({ status, dueAt }, NOW)).toBe(expected);
  });
});

describe("toStudentAssignments", () => {
  it("places each assignment in its published module", () => {
    const rows = toStudentAssignments(
      [
        item("a1", { status: "GRADED", grade: 18 }),
        item("a2", { linkedContent: { type: "TOPIC", name: "Research" } }),
      ],
      [
        trackModule("draft", [{ id: "x" }], "DRAFT"),
        trackModule("m1", []),
        trackModule("m2", [
          { id: "a1", type: "Report", mode: "Group", afterLesson: 3, maxPoints: 20 },
        ]),
      ],
      "cur1",
      NOW,
    );

    expect(rows[0]).toMatchObject({
      kind: "Report · Group",
      module: "Module 2",
      moduleName: "Topic m2",
      dueContext: "After lesson 3",
      status: "graded",
      score: 18,
      outOf: 20,
      href: "/admin/curriculum/cur1?tab=assignments&assignment=a1",
    });
    // Not found in the curriculum: falls back to what the assignment is linked to.
    expect(rows[1]).toMatchObject({
      kind: "Assignment",
      module: "Topic",
      moduleName: "Research",
      score: undefined,
      href: undefined,
    });
  });
});

describe("upcomingTrackDeadlines", () => {
  it("leaves out assignments the student has handed in", () => {
    const modules = [
      trackModule("m1", [
        { id: "a1", title: "Done", dueAt: "2026-11-12T00:00:00.000Z" },
        { id: "a2", title: "To do", dueAt: "2026-11-14T00:00:00.000Z" },
      ]),
    ];

    expect(
      upcomingTrackDeadlines(modules, {
        now: new Date(NOW),
        handedIn: new Set(["a1"]),
      }).map((deadline) => deadline.title),
    ).toEqual(["To do"]);
  });
});

const student = {
  id: "u1",
  name: "Ada Obi",
  firstName: "Ada",
  lastName: "Obi",
  email: "ada@example.com",
  role: "STUDENT",
  status: "ACTIVE",
  onboardingStatus: "COMPLETED",
  createdAt: "2026-09-01T00:00:00.000Z",
  studentProfile: [
    {
      cohort: { id: "c1", name: "Cohort 2026" },
      enrollment: [{ id: "e1", status: "ENROLLED", track: { id: "t1", name: "Design" } }],
    },
  ],
} satisfies AdminUser;

const page = (items: EnrollmentAssignment[]) =>
  envelope({ items, page: 1, limit: 100, total: items.length, totalPages: 1 });

describe("AssignmentsTab", () => {
  it("lists the enrollment's assignments from the API", async () => {
    mockApi({
      "GET /admin/enrollments/e1/assignments": page([
        item("a1", { assignmentName: "Visual hierarchy", status: "SUBMITTED" }),
        item("a2", { assignmentName: "Moodboard", status: "GRADED", grade: 80, dueAt: null }),
      ]),
      "GET /admin/curriculums": envelope([]),
    });
    renderWithClient(<AssignmentsTab student={student} firstName="Ada" />);

    expect(await screen.findByText("Visual hierarchy")).toBeInTheDocument();
    expect(screen.getByText("Submitted")).toBeInTheDocument();
    expect(screen.getByText("No due date")).toBeInTheDocument();
    expect(screen.getByText("80")).toBeInTheDocument();
  });

  it("says when there are none", async () => {
    mockApi({
      "GET /admin/enrollments/e1/assignments": page([]),
      "GET /admin/curriculums": envelope([]),
    });
    renderWithClient(<AssignmentsTab student={student} firstName="Ada" />);

    expect(await screen.findByText("No assignments yet")).toBeInTheDocument();
  });
});
