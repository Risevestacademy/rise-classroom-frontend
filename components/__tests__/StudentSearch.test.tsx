import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { envelope, mockApi, renderWithClient } from "@/test/utils";

const push = vi.fn();
let pathname = "/student/dashboard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const { SearchScreen } = await import("@/components/search/SearchScreen");
const { SearchBox, SearchButton } = await import("@/components/search/SearchBox");

const open = { instructorUnlocked: true, unlocked: true, completed: false };

/* Module 1 is open, with a lesson, a resource and an assignment; module 2 is still locked. */
const curriculum = [
  {
    id: "c1",
    trackId: "tr1",
    title: "Product design",
    status: "PUBLISHED",
    topics: [
      {
        id: "t1",
        title: "Design foundations",
        position: 1,
        lock: open,
        lessons: [
          {
            id: "l1",
            title: "Grids and layout",
            position: 1,
            lock: open,
            resources: [{ id: "r1", title: "Grid cheatsheet", type: "FILE" }],
            assignments: [
              { id: "a1", title: "Grid study", publishStatus: "PUBLISHED" },
            ],
          },
        ],
      },
      {
        id: "t2",
        title: "Advanced grids",
        position: 2,
        lessons: [{ id: "l2", title: "Grid systems at scale", position: 1 }],
      },
    ],
  },
];

function mockStudentSearchApi() {
  return mockApi({
    "GET /student/me/progress": envelope([{ enrollmentId: "e1", trackComplete: false }]),
    "GET /student/enrollments/e1/content": envelope(curriculum),
    "GET /live-sessions": envelope({ items: [], nextCursor: null }),
  });
}

beforeEach(() => {
  localStorage.clear();
  push.mockReset();
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("SearchScreen (student)", () => {
  it("finds the student's lessons, resources and assignments, linked to their own pages", async () => {
    pathname = "/student/search";
    window.history.replaceState(null, "", "/student/search?q=grid");
    const api = mockStudentSearchApi();
    renderWithClient(<SearchScreen scope="student" embedded />);

    const curriculumRegion = await screen.findByRole("region", { name: "Curriculum" });
    /* The highlight splits "Grid|s", so the lesson is found by the rest of its name and where it is. */
    expect(
      await within(curriculumRegion).findByRole("link", { name: /s and layout\s*Module 1/ }),
    ).toHaveAttribute("href", "/student/my-learning/lesson/l1");
    expect(within(curriculumRegion).getByRole("link", { name: /Grid cheatsheet/ })).toHaveAttribute(
      "href",
      "/student/my-learning/lesson/l1",
    );
    /* A locked lesson shows by title, marked locked. */
    expect(
      within(curriculumRegion).getByRole("link", { name: /Grid systems at scale/ }),
    ).toHaveTextContent("Locked");

    const assignmentsRegion = screen.getByRole("region", { name: "Assignments" });
    expect(within(assignmentsRegion).getByRole("link", { name: /Grid study/ })).toHaveAttribute(
      "href",
      "/student/assignments/a1",
    );

    expect(screen.queryByRole("tab", { name: /People|Cohorts|Tracks/ })).not.toBeInTheDocument();
    expect(
      api.fetchMock.mock.calls.some(([url]) => /\/(admin|instructor)\//.test(String(url))),
    ).toBe(false);
  });

  it("names what a student can search when nothing matches", async () => {
    window.history.replaceState(null, "", "/student/search?q=zzz");
    mockStudentSearchApi();
    renderWithClient(<SearchScreen scope="student" embedded />);

    expect(await screen.findByText("No results for “zzz”")).toBeInTheDocument();
    expect(screen.getByText(/modules, lessons, resources and assignments/)).toBeInTheDocument();
  });
});

describe("SearchBox (student)", () => {
  it("opens a result from the top bar and keeps the student's own recent searches", async () => {
    pathname = "/student/dashboard";
    window.history.replaceState(null, "", "/student/dashboard");
    mockStudentSearchApi();
    const user = userEvent.setup();
    renderWithClient(<SearchBox scope="student" />);

    await user.type(
      screen.getByRole("combobox", {
        name: "Search your lessons, assignments and live sessions",
      }),
      "grid study",
    );
    await screen.findByRole("option", { name: /Grid study/ });
    await user.keyboard("{ArrowDown}{Enter}");

    expect(push).toHaveBeenCalledWith("/student/assignments/a1");
    expect(JSON.parse(localStorage.getItem("rise.student.recent-searches")!)).toEqual([
      "grid study",
    ]);
  });

  it("links the small-screen button to the student search page", () => {
    renderWithClient(<SearchButton scope="student" />);
    expect(screen.getByRole("link", { name: "Search" })).toHaveAttribute(
      "href",
      "/student/search",
    );
  });
});
