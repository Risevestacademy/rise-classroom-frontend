import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";

import { MenteeProfile } from "@/app/mentor/students/[id]/MenteeProfile";
import { weekRangeFor } from "@/lib/control-tower";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

const notFound = vi.fn();

vi.mock("@/components/AppTopNav", () => ({ AppTopNav: () => null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
  notFound: () => notFound(),
}));

const mentee = {
  id: "ms1",
  mentorId: "m1",
  studentId: "sp1",
  active: true,
  assignedAt: "2026-11-05T00:00:00.000Z",
  endedAt: null,
  student: {
    id: "sp1",
    cohort: { id: "c1", name: "Cohort 2026" },
    user: { id: "u1", name: "Halima Obi", email: "halima@example.com" },
  },
};

const me = {
  id: "m1",
  firstName: "Tunde",
  lastName: "Bello",
  email: "tunde@example.com",
  role: "MENTOR",
  memberships: [
    {
      cohort: {
        id: "c1",
        name: "Cohort 2026",
        startDate: "2026-09-21T00:00:00.000Z",
        endDate: "2026-12-18T00:00:00.000Z",
      },
      track: { id: "t1", name: "Frontend" },
    },
  ],
};

const { weekStart, weekEnd } = weekRangeFor(new Date());
const thisWeek = {
  id: "wm1",
  studentId: "sp1",
  weekStart,
  weekEnd,
  goalSummary: "Ship the header",
  progress: null,
  challenges: null,
  priorities: "Layout",
  mentorMeetingOutcome: null,
  mentorFeedback: null,
  status: "SUBMITTED",
  createdAt: weekStart,
  updatedAt: weekStart,
};

function routes(extra: Record<string, unknown> = {}) {
  return {
    "GET /mentors/my-mentees": envelope([mentee]),
    "GET /me": envelope(me),
    "GET /live-sessions": envelope({ items: [], nextCursor: null }),
    "GET /weekly-metrics/student/sp1": envelope([thisWeek]),
    "GET /mentor/weekly-tasks": envelope({ items: [], page: 1, limit: 100, total: 0, totalPages: 0 }),
    ...extra,
  };
}

function openTab(tab: string) {
  window.history.replaceState(null, "", `/mentor/students/u1?tab=${tab}`);
}

beforeEach(() => openTab("overview"));
afterEach(() => notFound.mockClear());

describe("MenteeProfile", () => {
  it("shows the student with the mentor's track and their latest check-in", async () => {
    mockApi(routes());
    renderWithClient(<MenteeProfile userId="u1" />);

    expect(await screen.findByText("Halima Obi")).toBeInTheDocument();
    expect(screen.getByText("Frontend")).toBeInTheDocument();
    expect(screen.getByText("Cohort 2026")).toBeInTheDocument();
    expect(
      await screen.findByText(/Submitted and waiting for your review\./),
    ).toBeInTheDocument();
  });

  it("404s for someone who isn't one of the mentor's students", async () => {
    mockApi(routes());
    renderWithClient(<MenteeProfile userId="someone-else" />);

    await vi.waitFor(() => expect(notFound).toHaveBeenCalled());
  });

  it("lets the mentor review a submitted check-in", async () => {
    openTab("control-tower");
    const api = mockApi(
      routes({
        "PATCH /weekly-metrics/wm1/review": envelope({ ...thisWeek, status: "REVIEWED" }),
      }),
    );
    const { user } = renderWithClient(<MenteeProfile userId="u1" />);

    await user.type(
      await screen.findByRole("textbox", { name: "Feedback for this week" }),
      "Great focus this week",
    );
    await user.click(screen.getByRole("button", { name: "Mark as reviewed" }));

    await vi.waitFor(() =>
      expect(api.bodies("PATCH /weekly-metrics/wm1/review")).toEqual([
        { status: "REVIEWED", mentorFeedback: "Great focus this week" },
      ]),
    );
  });

  it("shows the feedback once a week is reviewed", async () => {
    openTab("control-tower");
    mockApi(
      routes({
        "GET /weekly-metrics/student/sp1": envelope([
          { ...thisWeek, status: "REVIEWED", mentorFeedback: "Nice work" },
        ]),
      }),
    );
    renderWithClient(<MenteeProfile userId="u1" />);

    expect(await screen.findByText("Nice work")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mark as reviewed" }),
    ).not.toBeInTheDocument();
  });

  it("lists the student's weekly tasks and sends changes back with feedback", async () => {
    openTab("tasks");
    const api = mockApi(
      routes({
        "GET /mentor/weekly-tasks": envelope({
          items: [
            {
              id: "task1",
              title: "Build the nav",
              dueDate: "2026-12-10T17:00:00.000Z",
              status: "SUBMITTED",
              submissionLink: "https://example.com/pr/1",
              submittedAt: "2026-12-09T10:00:00.000Z",
              isLate: false,
            },
          ],
          page: 1,
          limit: 100,
          total: 1,
          totalPages: 1,
        }),
        "POST /mentor/weekly-tasks/task1/review": envelope({}),
      }),
    );
    const { user } = renderWithClient(<MenteeProfile userId="u1" />);

    expect(await screen.findByText("Build the nav")).toBeInTheDocument();
    expect(api.urls("GET /mentor/weekly-tasks")[0].searchParams.get("studentId")).toBe("sp1");
    // A submitted task can't be deleted.
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Review" }));
    const dialog = await screen.findByRole("dialog");
    const askForChanges = within(dialog).getByRole("button", { name: "Ask for changes" });
    expect(askForChanges).toBeDisabled();

    await user.type(within(dialog).getByRole("textbox"), "Add the mobile menu");
    await user.click(askForChanges);

    await vi.waitFor(() =>
      expect(api.bodies("POST /mentor/weekly-tasks/task1/review")).toEqual([
        { decision: "REQUEST_CHANGES", feedback: "Add the mobile menu" },
      ]),
    );
  });
});
