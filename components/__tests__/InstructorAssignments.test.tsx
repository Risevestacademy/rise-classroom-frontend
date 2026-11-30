import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { CurriculumScopeProvider } from "@/features/curriculum/scope";
import type { AssignmentRecord, CurriculumRecord } from "@/features/curriculum/types";
import { makeTrack } from "@/test/fixtures";
import { curriculumTreeRoutes, envelope, mockApi, renderWithClient } from "@/test/utils";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
/* The navbar has its own data and tests. */
vi.mock("@/components/instructor-dashboard/InstructorNavbar", () => ({
  InstructorNavbar: () => null,
}));

const { default: InstructorAssignmentsPage } = await import("@/app/instructor/assignments/page");

const timestamps = { createdAt: "2026-09-01T00:00:00.000Z", updatedAt: "2026-09-01T00:00:00.000Z" };

const curriculum: CurriculumRecord = {
  ...timestamps,
  id: "c1",
  trackId: "track-1",
  cohortId: "cohort-1",
  title: "Frontend 2027",
  description: "",
  status: "ONGOING",
  publishStatus: "PUBLISHED",
  progressMode: "SEQUENTIAL",
  totalModules: 1,
  totalLessons: 0,
  totalAssignments: 2,
  cohort: { id: "cohort-1", name: "Cohort 4" },
};

const assignment = (id: string, title: string, publishStatus: "PUBLISHED" | "DRAFT"): AssignmentRecord => ({
  ...timestamps,
  id,
  topicId: "t1",
  lessonId: null,
  title,
  dueAt: "2027-01-20T17:00:00.000Z",
  submissionType: "LINK",
  maxScore: 10,
  publishStatus,
  attachments: [],
});

const page = (items: unknown[]) =>
  envelope({ items, page: 1, limit: 100, total: items.length, totalPages: 1 });

const submission = (id: string, name: string, status: string, submittedAt: string, score: number | null = null) => ({
  id,
  assignmentId: "a1",
  status,
  submittedAt,
  isLate: false,
  score,
  studentProfile: { id: `p-${id}`, user: { id: `u-${id}`, name, email: `${id}@example.com` } },
});

async function renderPage(tab?: string) {
  const api = mockApi({
    "GET /instructor/tracks": envelope([
      {
        id: "it-1",
        instructorId: "i1",
        trackId: "track-1",
        cohortId: "cohort-1",
        track: makeTrack({ id: "track-1", name: "Frontend" }),
      },
    ]),
    "GET /instructor/curriculums": envelope([curriculum]),
    /* The curriculum list counts each curriculum's students. */
    "GET /instructor/students": envelope([]),
    "GET /auth/get-session": { user: { id: "i1", role: "INSTRUCTOR" }, session: {} },
    ...curriculumTreeRoutes("instructor", "c1", [
      {
        ...timestamps,
        id: "t1",
        curriculumId: "c1",
        title: "HTML basics",
        description: "",
        position: 0,
        publishStatus: "PUBLISHED",
        outcomes: [],
        resources: [],
        lessons: [],
        assignments: [
          assignment("a1", "Landing page", "PUBLISHED"),
          assignment("a2", "Unfinished brief", "DRAFT"),
        ],
      },
    ]),
    "GET /instructor/assignments/a1/submissions": page([
      submission("s1", "Ngozi Eze", "SUBMITTED", "2027-01-12T09:00:00.000Z"),
      submission("s2", "Tobi Bello", "SUBMITTED", "2027-01-10T09:00:00.000Z"),
      submission("s3", "Ada Obi", "GRADED", "2027-01-08T09:00:00.000Z", 8),
    ]),
    "GET /instructor/submissions/s2": envelope({
      id: "s2",
      assignmentId: "a1",
      status: "SUBMITTED",
      submittedAt: "2027-01-10T09:00:00.000Z",
      submissionType: "LINK",
      linkUrl: "https://example.com/landing",
      studentProfile: { id: "p-s2", user: { id: "u-s2", name: "Tobi Bello", email: "s2@example.com" } },
    }),
  });

  await act(async () => {
    renderWithClient(
      <CurriculumScopeProvider role="instructor">
        <React.Suspense>
          <InstructorAssignmentsPage searchParams={Promise.resolve({ tab })} />
        </React.Suspense>
      </CurriculumScopeProvider>,
    );
  });
  return api;
}

const rowTitles = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[1].textContent);

describe("Instructor assignments", () => {
  it("lists work to review, longest waiting first, from the assignment endpoints", async () => {
    const api = await renderPage();

    expect(await screen.findByText("Ngozi Eze")).toBeInTheDocument();
    expect(rowTitles()).toEqual(["Tobi Bello", "Ngozi Eze"]);
    expect(screen.getByText("2 submissions to review")).toBeInTheDocument();
    /* Only published assignments can have submissions. */
    expect(api.urls("GET /instructor/assignments/a2/submissions")).toHaveLength(0);
    /* Weekly tasks aren't part of this page. */
    expect(api.urls("GET /instructor/weekly-tasks")).toHaveLength(0);
  });

  it("counts what's waiting on the To review tab", async () => {
    await renderPage();

    const tab = await screen.findByRole("tab", { name: /To review/ });
    expect(await within(tab).findByText("2")).toBeInTheDocument();
  });

  it("shows grades on the Reviewed tab", async () => {
    await renderPage("reviewed");

    expect(await screen.findByText("Ada Obi")).toBeInTheDocument();
    expect(screen.getByText("8/10")).toBeInTheDocument();
    expect(screen.queryByText("Ngozi Eze")).not.toBeInTheDocument();
  });

  it("opens a submission in the grading dialog", async () => {
    await renderPage();
    const user = userEvent.setup();

    /* Tobi's submission is first: the longest waiting. */
    await screen.findByText("Tobi Bello");
    await user.click(screen.getAllByRole("button", { name: "Landing page" })[0]);

    expect(await screen.findByRole("dialog", { name: "View submission" })).toBeInTheDocument();
  });

  it("filters by student or assignment", async () => {
    await renderPage();
    const user = userEvent.setup();

    await screen.findByText("Ngozi Eze");
    await user.type(screen.getByRole("searchbox", { name: /Search/ }), "ngozi");

    expect(rowTitles()).toEqual(["Ngozi Eze"]);
  });
});
