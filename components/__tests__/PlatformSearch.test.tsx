import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { envelope, mockApi, renderWithClient } from "@/test/utils";

const push = vi.fn();
let pathname = "/platform-admin/dashboard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

/* The top nav brings the session's profile menu along; it doesn't matter on the pages. */
vi.mock("@/components/platform-admin/PlatformTopNav", () => ({
  PlatformTopNav: () => null,
}));

const { SearchScreen } = await import("@/components/search/SearchScreen");
const { SearchBox, SearchButton } = await import("@/components/search/SearchBox");
const { Academies } = await import("@/app/platform-admin/academies/Academies");

const admin = (id: string, name: string, onboardingStatus = "COMPLETED") => ({
  id: `admin-${id}`,
  name,
  email: `${id}@example.com`,
  onboardingStatus,
  onboardedAt: null,
  lastActiveAt: null,
});

const organizations = [
  {
    id: "a1",
    name: "Lagos Code Academy",
    slug: "lagos-code-academy",
    status: "ACTIVE",
    createdAt: "2026-09-01T09:00:00.000Z",
    updatedAt: "2026-09-01T09:00:00.000Z",
    counts: { users: 12, cohorts: 1, tracks: 2 },
    admin: admin("a1", "Ada Obi"),
  },
  {
    id: "a2",
    name: "Pixel Academy",
    slug: "pixel-academy",
    status: "SUSPENDED",
    createdAt: "2026-10-01T09:00:00.000Z",
    updatedAt: "2026-10-01T09:00:00.000Z",
    counts: { users: 1, cohorts: 0, tracks: 0 },
    admin: admin("a2", "Tobi Lade"),
  },
];

const applications = [
  {
    id: "app-r1",
    fullName: "Chidi Okeke",
    email: "chidi@example.com",
    academyName: "Bright Future Academy",
    website: null,
    learningSpaceType: "BOOTCAMP",
    estimatedLearners: "FROM_51_TO_200",
    status: "NEW",
    reviewedAt: null,
    createdAt: "2026-10-10T09:00:00.000Z",
    updatedAt: "2026-10-10T09:00:00.000Z",
    organization: null,
  },
];

const page = <T,>(items: T[]) => ({ items, page: 1, limit: 50, total: items.length, totalPages: 1 });

function mockPlatformApi() {
  return mockApi({
    "GET /platform/organizations": envelope(page(organizations)),
    "GET /platform/organization-applications": (_body: unknown, url: URL) =>
      envelope(
        page(
          applications.filter(
            (item) => !url.searchParams.get("status") || item.status === url.searchParams.get("status"),
          ),
        ),
      ),
  });
}

beforeEach(() => {
  localStorage.clear();
  push.mockReset();
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("SearchScreen (platform admin)", () => {
  it("finds academies and onboarding requests, linked to their pages", async () => {
    pathname = "/platform-admin/search";
    window.history.replaceState(null, "", "/platform-admin/search?q=academy");
    const api = mockPlatformApi();
    renderWithClient(<SearchScreen scope="platform-admin" />);

    expect(await screen.findByText("3 results for “academy”")).toBeInTheDocument();
    const academies = screen.getByRole("region", { name: "Academies" });
    expect(within(academies).getByRole("link", { name: /Lagos Code Academy/ })).toHaveAttribute(
      "href",
      "/platform-admin/academies?academy=a1",
    );
    expect(within(academies).getByText("Suspended")).toBeInTheDocument();

    const requests = screen.getByRole("region", { name: "Onboarding requests" });
    expect(within(requests).getByRole("link", { name: /Bright Future Academy/ })).toHaveAttribute(
      "href",
      "/platform-admin/onboarding-requests?request=app-r1",
    );
    expect(within(requests).getByText("New")).toBeInTheDocument();

    /* Never touches an academy's own endpoints, and has no live sessions note. */
    expect(api.fetchMock.mock.calls.some(([url]) => String(url).includes("/admin/"))).toBe(false);
    expect(screen.queryByText(/Live sessions are searched/)).not.toBeInTheDocument();
  });

  it("finds an academy by its super admin's name", async () => {
    window.history.replaceState(null, "", "/platform-admin/search?q=tobi");
    mockPlatformApi();
    renderWithClient(<SearchScreen scope="platform-admin" />);

    const academies = await screen.findByRole("region", { name: "Academies" });
    expect(await within(academies).findByRole("link", { name: /Pixel Academy/ })).toBeInTheDocument();
    expect(within(academies).queryByText(/Lagos Code Academy/)).not.toBeInTheDocument();
  });

  it("names what a platform admin can search when nothing matches", async () => {
    window.history.replaceState(null, "", "/platform-admin/search?q=zzz");
    mockPlatformApi();
    renderWithClient(<SearchScreen scope="platform-admin" />);

    expect(await screen.findByText("No results for “zzz”")).toBeInTheDocument();
    expect(screen.getByText(/academy names, their admins' names and emails/)).toBeInTheDocument();
  });
});

describe("SearchBox (platform admin)", () => {
  it("shows quick results and opens the platform search page on Enter", async () => {
    pathname = "/platform-admin/dashboard";
    window.history.replaceState(null, "", "/platform-admin/dashboard");
    mockPlatformApi();
    const user = userEvent.setup();
    renderWithClient(<SearchBox scope="platform-admin" />);

    const box = screen.getByRole("combobox", { name: "Search academies and onboarding requests" });
    await user.type(box, "lagos");

    const list = await screen.findByRole("listbox", { name: "Search results" });
    expect(await within(list).findByRole("option", { name: /Lagos Code Academy/ })).toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledWith("/platform-admin/search?q=lagos");
    expect(JSON.parse(localStorage.getItem("rise.platform-admin.recent-searches")!)).toEqual(["lagos"]);
  });

  it("opens an academy from the arrow keys", async () => {
    pathname = "/platform-admin/dashboard";
    mockPlatformApi();
    const user = userEvent.setup();
    renderWithClient(<SearchBox scope="platform-admin" />);

    await user.type(screen.getByRole("combobox"), "lagos");
    await screen.findByRole("option", { name: /Lagos Code Academy/ });
    await user.keyboard("{ArrowDown}{Enter}");

    expect(push).toHaveBeenCalledWith("/platform-admin/academies?academy=a1");
  });

  it("links the small-screen button to the platform search page", () => {
    renderWithClient(<SearchButton scope="platform-admin" />);
    expect(screen.getByRole("link", { name: "Search" })).toHaveAttribute(
      "href",
      "/platform-admin/search",
    );
  });
});

describe("Opening a search result", () => {
  it("opens the academy's details from ?academy=, and closing clears it", async () => {
    pathname = "/platform-admin/academies";
    window.history.replaceState(null, "", "/platform-admin/academies?academy=a1");
    mockPlatformApi();
    const user = userEvent.setup();
    renderWithClient(<Academies />);

    const panel = await screen.findByRole("dialog", { name: "Academy details" });
    expect(within(panel).getAllByText("Lagos Code Academy").length).toBeGreaterThan(0);

    await user.click(within(panel).getByRole("button", { name: "Close academy details" }));
    expect(window.location.search).toBe("");
  });
});
