import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { envelope, mockApi, renderWithClient } from "@/test/utils";

const push = vi.fn();
let pathname = "/instructor/dashboard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const { SearchScreen } = await import("@/components/search/SearchScreen");
const { SearchBox, SearchButton } = await import("@/components/search/SearchBox");

/* The instructor teaches Design to two cohorts. */
const assignments = [
  {
    id: "as1",
    instructorId: "i1",
    trackId: "tr1",
    cohortId: "co1",
    track: { id: "tr1", name: "Design", description: "UI and UX", status: "ACTIVE" },
    cohort: { id: "co1", name: "Cohort 2026", year: "2026", status: "ONGOING" },
  },
  {
    id: "as2",
    instructorId: "i1",
    trackId: "tr1",
    cohortId: "co2",
    track: { id: "tr1", name: "Design", description: "UI and UX", status: "ACTIVE" },
    cohort: { id: "co2", name: "Cohort 2027", year: "2027", status: "ONGOING" },
  },
];

function student(id: string, name: string, email: string, status = "ACTIVE") {
  return {
    id: `sp-${id}`,
    enrollmentId: `en-${id}`,
    user: { id, name, email, status, onboardingStatus: "COMPLETED" },
  };
}

function mockInstructorSearchApi() {
  return mockApi({
    "GET /instructor/tracks": envelope(assignments),
    "GET /instructor/students": (_body: unknown, url: URL) =>
      envelope(
        url.searchParams.get("cohortId") === "co1"
          ? [student("u1", "Ada Obi", "ada@example.com"), student("u2", "Tobi Lade", "tobi@example.com")]
          : /* Ada is on both cohorts, so she must show once. */
            [student("u1", "Ada Obi", "ada@example.com"), student("u3", "Adaeze Eke", "eze@example.com", "SUSPENDED")],
      ),
    "GET /instructor/curriculums": envelope([]),
    "GET /live-sessions": envelope({ items: [], nextCursor: null }),
  });
}

beforeEach(() => {
  localStorage.clear();
  push.mockReset();
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

describe("SearchScreen (instructor)", () => {
  it("finds the instructor's own students, linked to their instructor pages", async () => {
    pathname = "/instructor/search";
    window.history.replaceState(null, "", "/instructor/search?q=ada");
    const api = mockInstructorSearchApi();
    renderWithClient(<SearchScreen scope="instructor" />);

    expect(await screen.findByText("2 results for “ada”")).toBeInTheDocument();
    const students = screen.getByRole("region", { name: "Students" });
    expect(within(students).getAllByRole("link", { name: /Ada Obi/ })).toHaveLength(1);
    expect(within(students).getByRole("link", { name: /Ada Obi/ })).toHaveAttribute(
      "href",
      "/instructor/students/u1",
    );
    expect(within(students).getByText("Suspended")).toBeInTheDocument();
    // Never touches the admin endpoints.
    expect(api.fetchMock.mock.calls.some(([url]) => String(url).includes("/admin/"))).toBe(false);
  });

  it("finds each track and cohort the instructor teaches", async () => {
    window.history.replaceState(null, "", "/instructor/search?q=design");
    mockInstructorSearchApi();
    renderWithClient(<SearchScreen scope="instructor" />);

    const tracks = await screen.findByRole("region", { name: "My tracks" });
    expect(await within(tracks).findByRole("link", { name: /Cohort 2026/ })).toHaveAttribute(
      "href",
      "/instructor/my-tracks/as1",
    );
    expect(within(tracks).getByRole("link", { name: /Cohort 2027/ })).toHaveAttribute(
      "href",
      "/instructor/my-tracks/as2",
    );
  });

  it("has no cohorts tab and keeps its own recent searches", async () => {
    window.history.replaceState(null, "", "/instructor/search");
    localStorage.setItem("rise.admin.recent-searches", JSON.stringify(["admin only"]));
    localStorage.setItem("rise.instructor.recent-searches", JSON.stringify(["ada"]));
    mockInstructorSearchApi();
    renderWithClient(<SearchScreen scope="instructor" />);

    const recent = screen.getByRole("region", { name: "Recent searches" });
    expect(within(recent).getByRole("link", { name: "ada" })).toHaveAttribute(
      "href",
      "/instructor/search?q=ada",
    );
    expect(within(recent).queryByText("admin only")).not.toBeInTheDocument();
  });

  it("names what an instructor can search when nothing matches", async () => {
    window.history.replaceState(null, "", "/instructor/search?q=zzz");
    mockInstructorSearchApi();
    renderWithClient(<SearchScreen scope="instructor" />);

    expect(await screen.findByText("No results for “zzz”")).toBeInTheDocument();
    expect(screen.getByText(/your students' names and emails/)).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Cohorts/ })).not.toBeInTheDocument();
  });
});

describe("SearchBox (instructor)", () => {
  it("shows quick results and opens the instructor search page on Enter", async () => {
    pathname = "/instructor/dashboard";
    window.history.replaceState(null, "", "/instructor/dashboard");
    mockInstructorSearchApi();
    const user = userEvent.setup();
    renderWithClient(<SearchBox scope="instructor" />);

    const box = screen.getByRole("combobox", {
      name: "Search students, tracks, curriculum and sessions",
    });
    await user.type(box, "ada");

    const list = await screen.findByRole("listbox", { name: "Search results" });
    expect(await within(list).findByRole("option", { name: /Ada Obi/ })).toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledWith("/instructor/search?q=ada");
    expect(JSON.parse(localStorage.getItem("rise.instructor.recent-searches")!)).toEqual(["ada"]);
    expect(localStorage.getItem("rise.admin.recent-searches")).toBeNull();
  });

  it("opens a student's instructor page from the arrow keys", async () => {
    pathname = "/instructor/dashboard";
    mockInstructorSearchApi();
    const user = userEvent.setup();
    renderWithClient(<SearchBox scope="instructor" />);

    await user.type(screen.getByRole("combobox"), "tobi");
    await screen.findByRole("option", { name: /Tobi Lade/ });
    await user.keyboard("{ArrowDown}{Enter}");

    expect(push).toHaveBeenCalledWith("/instructor/students/u2");
  });

  it("links the small-screen button to the instructor search page", () => {
    renderWithClient(<SearchButton scope="instructor" />);
    expect(screen.getByRole("link", { name: "Search" })).toHaveAttribute(
      "href",
      "/instructor/search",
    );
  });
});
