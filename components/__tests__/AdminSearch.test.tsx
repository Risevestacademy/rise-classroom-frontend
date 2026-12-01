import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { envelope, mockApi, renderWithClient, reply } from "@/test/utils";

const push = vi.fn();
let pathname = "/admin/search";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const { SearchScreen } = await import("@/components/search/SearchScreen");
const { AdminSearchBox } = await import("@/components/search/AdminSearchBox");

const people = {
  items: [
    {
      id: "m1",
      name: "Ada Obi",
      firstName: "Ada",
      lastName: "Obi",
      email: "ada@example.com",
      description: "Product designer",
      role: "MENTOR",
      status: "ACTIVE",
      onboardingStatus: "COMPLETED",
      createdAt: "2026-10-01T00:00:00.000Z",
    },
  ],
  page: 1,
  limit: 50,
  total: 1,
  totalPages: 1,
};

function mockSearchApi(overrides: Record<string, unknown> = {}) {
  return mockApi({
    "GET /admin/users": envelope(people),
    "GET /admin/cohorts": envelope([
      { id: "co1", name: "Ada cohort", year: "2026", status: "ONGOING" },
    ]),
    "GET /admin/tracks": envelope([
      { id: "tr1", name: "Design", description: "UI and UX", status: "ACTIVE" },
    ]),
    "GET /admin/curriculums": envelope([]),
    "GET /live-sessions": envelope({ items: [], nextCursor: null }),
    ...overrides,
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

describe("SearchScreen", () => {
  it("groups people and cohorts that match the query", async () => {
    pathname = "/admin/search";
    window.history.replaceState(null, "", "/admin/search?q=ada");
    mockSearchApi();
    renderWithClient(<SearchScreen />);

    expect(await screen.findByText("2 results for “ada”")).toBeInTheDocument();
    const peopleSection = screen.getByRole("region", { name: "People" });
    expect(within(peopleSection).getByRole("link", { name: /Ada Obi/ })).toHaveAttribute(
      "href",
      "/admin/mentors/m1",
    );
    expect(within(peopleSection).getByText("Mentor · Product designer")).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Cohorts" })).getByRole("link", {
        name: /Ada cohort/,
      }),
    ).toHaveAttribute("href", "/admin/cohorts/co1");
    // Kinds with nothing to show are left out of the All tab.
    expect(screen.queryByRole("region", { name: "Tracks" })).not.toBeInTheDocument();
  });

  it("says so when nothing matches", async () => {
    window.history.replaceState(null, "", "/admin/search?q=zzz");
    mockSearchApi({ "GET /admin/users": envelope({ ...people, items: [], total: 0 }) });
    renderWithClient(<SearchScreen />);

    expect(await screen.findByText("No results for “zzz”")).toBeInTheDocument();
  });

  it("offers a retry when one kind fails to load", async () => {
    window.history.replaceState(null, "", "/admin/search?q=ada&tab=sessions");
    mockSearchApi({ "GET /live-sessions": reply(500) });
    renderWithClient(<SearchScreen />);

    expect(await screen.findByText("Couldn’t load live sessions.", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("lists recent searches before anything is typed", async () => {
    window.history.replaceState(null, "", "/admin/search");
    localStorage.setItem("rise.admin.recent-searches", JSON.stringify(["design", "ada"]));
    mockSearchApi();
    const user = userEvent.setup();
    renderWithClient(<SearchScreen />);

    const recent = screen.getByRole("region", { name: "Recent searches" });
    expect(within(recent).getByRole("link", { name: "design" })).toHaveAttribute(
      "href",
      "/admin/search?q=design",
    );
    await user.click(within(recent).getByRole("button", { name: "Remove “design” from recent searches" }));
    expect(within(recent).queryByRole("link", { name: "design" })).not.toBeInTheDocument();
  });
});

describe("AdminSearchBox", () => {
  it("shows quick results and opens the search page on Enter", async () => {
    pathname = "/admin/dashboard";
    window.history.replaceState(null, "", "/admin/dashboard");
    mockSearchApi();
    const user = userEvent.setup();
    renderWithClient(<AdminSearchBox />);

    const box = screen.getByRole("combobox", { name: "Search people, cohorts, curriculum and sessions" });
    await user.type(box, "ada");

    const list = await screen.findByRole("listbox", { name: "Search results" });
    expect(await within(list).findByRole("option", { name: /Ada Obi/ })).toBeInTheDocument();
    expect(within(list).getByRole("option", { name: "See all results for “ada”" })).toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledWith("/admin/search?q=ada");
    expect(JSON.parse(localStorage.getItem("rise.admin.recent-searches")!)).toEqual(["ada"]);
  });

  it("opens the highlighted result with the arrow keys", async () => {
    pathname = "/admin/dashboard";
    mockSearchApi();
    const user = userEvent.setup();
    renderWithClient(<AdminSearchBox />);

    await user.type(screen.getByRole("combobox"), "ada");
    await screen.findByRole("option", { name: /Ada Obi/ });
    await user.keyboard("{ArrowDown}{Enter}");

    expect(push).toHaveBeenCalledWith("/admin/mentors/m1");
  });
});
