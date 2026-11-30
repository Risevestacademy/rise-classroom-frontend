import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";

import DashboardOverview from "@/app/instructor/dashboard/page";
import type { ApiLiveSession } from "@/lib/live-sessions";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

/* The navbar and setup guide have their own tests and their own data. */
vi.mock("@/components/instructor-dashboard/InstructorNavbar", () => ({
  InstructorNavbar: () => null,
}));
vi.mock("@/components/instructor-setup/InstructorSetup", () => ({
  InstructorSetupChecklist: () => null,
}));

/* Friday 15 January 2027, mid-morning. */
const now = new Date(2027, 0, 15, 10, 0).getTime();
const iso = (hoursFromNow: number) => new Date(now + hoursFromNow * 3_600_000).toISOString();

const page = <T,>(items: T[], total = items.length) =>
  envelope({ items, page: 1, limit: 100, total, totalPages: 1 });

const liveClass: ApiLiveSession = {
  id: "s-1",
  title: "Flexbox clinic",
  description: "",
  roomName: "rise-session-1",
  type: "TRACK_MEETING",
  status: "SCHEDULED",
  hostId: "i-1",
  host: { id: "i-1", name: "Tunde Bello" },
  scheduledStartAt: iso(2),
  scheduledEndAt: iso(3),
  track: { id: "t1", name: "Frontend" },
};

const tree = {
  id: "c1",
  title: "Frontend 2027",
  trackId: "t1",
  cohortId: "co1",
  publishStatus: "PUBLISHED",
  topics: [
    {
      id: "m1",
      title: "HTML basics",
      position: 1,
      publishStatus: "PUBLISHED",
      instructorUnlocked: true,
      assignments: [
        { id: "a1", title: "Landing page", dueAt: iso(26), publishStatus: "PUBLISHED" },
      ],
      lessons: [
        {
          id: "l1",
          title: "Tags",
          position: 1,
          publishStatus: "PUBLISHED",
          instructorUnlocked: true,
          /* The API lists a lesson's assignment under its module too. */
          assignments: [
            { id: "a1", title: "Landing page", dueAt: iso(26), publishStatus: "PUBLISHED" },
          ],
        },
      ],
    },
    {
      id: "m2",
      title: "Testing",
      position: 2,
      publishStatus: "DRAFT",
      instructorUnlocked: false,
      assignments: [],
      lessons: [],
    },
  ],
};

function renderDashboard() {
  const api = mockApi({
    "GET /auth/get-session": { user: { id: "i-1", firstName: "Tunde", role: "INSTRUCTOR" }, session: {} },
    "GET /instructor/tracks": envelope([
      {
        id: "assignment-1",
        instructorId: "i-1",
        trackId: "t1",
        cohortId: "co1",
        track: { id: "t1", name: "Frontend" },
        cohort: { id: "co1", name: "Cohort 2027" },
        counts: { students: 12, modules: 2, lessons: 1, assignments: 1 },
      },
    ]),
    "GET /instructor/curriculums": envelope([
      { id: "c1", title: "Frontend 2027", trackId: "t1", cohortId: "co1", publishStatus: "PUBLISHED" },
    ]),
    "GET /instructor/curriculums/c1/tree": envelope(tree),
    "GET /instructor/lessons/l1/notes": page([], 2),
    "GET /instructor/assignments/a1/submissions": page([
      {
        id: "sub-1",
        assignmentId: "a1",
        status: "SUBMITTED",
        submittedAt: iso(-2),
        isLate: false,
        studentProfile: { id: "p1", user: { id: "u1", name: "Ngozi Eze", email: "ngozi@example.com" } },
      },
    ]),
    /* Three weekly tasks wait for review; none submitted recently enough to list. */
    "GET /instructor/weekly-tasks": page([], 3),
    "GET /live-sessions": envelope({ items: [liveClass], nextCursor: null }),
  });
  return { ...renderWithClient(<DashboardOverview />), api };
}

/* The number on one of the four cards. */
async function cardValue(label: string) {
  const card = (await screen.findByText(label)).parentElement!;
  return within(card);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Instructor dashboard", () => {
  it("fills the four cards from the API", async () => {
    renderDashboard();

    /* 3 weekly tasks + 1 assignment submission */
    expect(await (await cardValue("Pending reviews")).findByText("4")).toBeInTheDocument();
    /* The draft module */
    expect(await (await cardValue("Upcoming content")).findByText("1")).toBeInTheDocument();
    /* Unread notes on the open lesson */
    expect(await (await cardValue("Student questions")).findByText("2")).toBeInTheDocument();
    expect(await (await cardValue("Live sessions today")).findByText("1")).toBeInTheDocument();
  });

  it("shows each track's students, modules and how much is open", async () => {
    renderDashboard();

    expect(await screen.findByText("12 students • 2 modules")).toBeInTheDocument();
    expect(await screen.findByText("50% complete")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 modules open")).toBeInTheDocument();
    expect(screen.getByText("Module 2 · Testing")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  });

  it("lists what's coming up: the live class, the deadline, then the draft", async () => {
    renderDashboard();

    expect(await screen.findByText(/Flexbox clinic/)).toBeInTheDocument();
    expect(screen.getByText(/Landing page$/)).toBeInTheDocument();
    expect(screen.getByText(/To publish/)).toBeInTheDocument();
    expect(screen.getAllByText("Tomorrow")).toHaveLength(1);
  });

  it("shows the latest submissions, each once", async () => {
    const { api } = renderDashboard();

    expect(await screen.findByText("Ngozi Eze submitted “Landing page”")).toBeInTheDocument();
    expect(screen.getAllByText("Ngozi Eze submitted “Landing page”")).toHaveLength(1);
    expect(api.urls("GET /instructor/assignments/a1/submissions")).toHaveLength(1);
    expect(screen.getByText("Frontend · 2h ago")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Schedule an activity/ })).toHaveAttribute(
      "href",
      "/instructor/calendar",
    );
  });
});
