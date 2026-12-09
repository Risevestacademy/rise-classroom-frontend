import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ProgressTab } from "@/components/student-profile/ProgressTab";
import type { AdminUser } from "@/lib/admin";
import {
  moduleLearningItems,
  useOverallProgress,
  type ModuleProgress,
  type StudentAssignment,
} from "@/lib/student-profile";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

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

const lessons = (done: number, total: number) =>
  Array.from({ length: total }, (_, index) => ({
    id: `l${index}`,
    title: `Lesson ${index + 1}`,
    position: index,
    completed: index < done,
  }));

const moduleRow = (
  id: string,
  title: string,
  done: number,
  total: number,
  status = done === 0 ? "NOT_STARTED" : done === total ? "COMPLETED" : "IN_PROGRESS",
) => ({
  id,
  title,
  description: `${title} description`,
  position: 0,
  totalLessons: total,
  completedLessons: done,
  percentage: total === 0 ? null : Math.round((done / total) * 100),
  status: total === 0 ? "NO_LESSONS" : status,
  lessons: lessons(done, total),
});

const enrollmentProgress = envelope({
  enrollmentId: "e1",
  studentProfileId: "sp1",
  cohortId: "c1",
  trackId: "t1",
  totalLessons: 7,
  completedLessons: 5,
  percentage: 71,
  curricula: [
    {
      id: "cur1",
      title: "Design curriculum",
      totalLessons: 7,
      completedLessons: 5,
      percentage: 71,
      modules: [
        moduleRow("m1", "Design basics", 4, 4),
        moduleRow("m2", "Figma", 1, 3),
        moduleRow("m3", "Coming soon", 0, 0),
      ],
    },
  ],
});

describe("ProgressTab", () => {
  it("shows the enrollment's progress, module by module", async () => {
    const api = mockApi({
      "GET /admin/enrollments/e1/curriculum-progress": enrollmentProgress,
    });
    renderWithClient(<ProgressTab student={student} track="Design" cohort="Cohort 2026" />);

    expect(await screen.findByText("71%")).toBeInTheDocument();
    expect(screen.getByText("5 of 7 lessons completed")).toBeInTheDocument();
    expect(screen.getByText("Design Track")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Module 1.*100%/ })).toBeInTheDocument();
    // A module with no lessons shows its lesson count instead of a percentage.
    expect(screen.getByRole("button", { name: /Module 3.*0 lessons/ })).toBeInTheDocument();
    expect(api.urls("GET /admin/enrollments/e1/curriculum-progress")).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: /Module 2/ }));

    expect(screen.getByRole("heading", { name: "Figma" })).toBeInTheDocument();
    expect(screen.getByText("1 of 3 learning items completed")).toBeInTheDocument();
    // The module's lessons show as learning items.
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getAllByText("Not started")).toHaveLength(2);
    expect(screen.queryByText("No learning items to show for this module yet.")).not.toBeInTheDocument();
  });

  it("says there are no modules for a student without an enrollment", async () => {
    mockApi({});
    renderWithClient(<ProgressTab student={{ ...student, studentProfile: [] }} />);

    expect(await screen.findByText("No modules yet")).toBeInTheDocument();
  });
});

describe("moduleLearningItems", () => {
  const basics: ModuleProgress = {
    id: "m1",
    label: "Module 1",
    name: "Basics",
    description: "",
    completed: 1,
    total: 2,
    progress: 50,
    lessons: [
      { id: "l1", title: "Intro", completed: true },
      { id: "l2", title: "Next", completed: false },
    ],
  };
  const assignment = (id: string, moduleId?: string, lessonId?: string): StudentAssignment => ({
    id,
    title: id,
    kind: "Assignment",
    module: "Module 1",
    moduleName: "Basics",
    dueAt: null,
    dueContext: "",
    status: "notSubmitted",
    moduleId,
    lessonId,
  });

  it("puts each assignment after its lesson, and the module's own ones last", () => {
    const items = moduleLearningItems(basics, [
      assignment("module-wide", "m1"),
      assignment("after-intro", "m1", "l1"),
      assignment("other-module", "m2", "x"),
    ]);

    expect(items.map((item) => item.id)).toEqual(["l1", "after-intro", "l2", "module-wide"]);
    expect(items[0]).toMatchObject({ kind: "lesson", number: 1, completed: true });
  });
});

function Progress({ ids }: { ids: string[] }) {
  const progress = useOverallProgress(
    ids.map((profileId) => ({ profileId, cohortId: "c1", trackId: "t1" })),
  );
  return (
    <ul>
      {ids.map((id) => (
        <li key={id}>{`${id}: ${progress.has(id) ? progress.get(id) : "loading"}`}</li>
      ))}
    </ul>
  );
}

const enrollment = (profileId: string, cohortId: string, done: number, total: number) => ({
  enrollmentId: `${profileId}-${cohortId}`,
  studentProfileId: profileId,
  cohort: { id: cohortId, name: cohortId },
  track: { id: "t1", name: "Design" },
  totalLessons: total,
  completedLessons: done,
  percentage: total === 0 ? null : Math.round((done / total) * 100),
});

describe("useOverallProgress", () => {
  it("reads every student's progress in one list, counting only the asked cohort", async () => {
    const api = mockApi({
      "GET /admin/students/curriculum-progress": envelope({
        items: [
          {
            userId: "u1",
            name: "Ada",
            email: "ada@example.com",
            image: null,
            totalLessons: 14,
            completedLessons: 11,
            percentage: 79,
            enrollments: [enrollment("sp1", "c1", 1, 4), enrollment("sp1", "other", 10, 10)],
          },
          {
            userId: "u2",
            name: "Bayo",
            email: "bayo@example.com",
            image: null,
            totalLessons: 0,
            completedLessons: 0,
            percentage: null,
            enrollments: [enrollment("sp2", "c1", 0, 0)],
          },
        ],
        page: 1,
        limit: 100,
        total: 2,
        totalPages: 1,
      }),
    });
    renderWithClient(<Progress ids={["sp1", "sp2"]} />);

    expect(await screen.findByText("sp1: 25")).toBeInTheDocument();
    expect(screen.getByText("sp2: null")).toBeInTheDocument();
    expect(api.urls("GET /admin/students/curriculum-progress")).toHaveLength(1);
  });
});
