import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { Announcement } from "@/lib/announcements";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const { AnnouncementsScreen } = await import(
  "@/components/announcements/AnnouncementsScreen"
);

const page = (items: Announcement[]) =>
  envelope({ items, page: 1, limit: 100, total: items.length, totalPages: 1 });

const announcement = (overrides: Partial<Announcement> = {}): Announcement => ({
  id: "a1",
  title: "Welcome back",
  description: "Classes start Monday.",
  status: "PUBLISHED",
  scope: "TRACK",
  cohortId: "c1",
  trackId: "t1",
  authorId: "admin-1",
  authorRole: "SUPERADMIN",
  author: { id: "admin-1", firstName: "Amaka", lastName: "Obi", role: "SUPERADMIN" },
  publishedAt: "2026-11-16T08:00:00.000Z",
  createdAt: "2026-11-16T07:00:00.000Z",
  updatedAt: "2026-11-16T08:00:00.000Z",
  links: [],
  attachments: [
    {
      id: "f1",
      fileName: "timetable.pdf",
      mimeType: "application/pdf",
      sizeBytes: 2048,
      createdAt: "2026-11-16T07:00:00.000Z",
      downloadUrl: "/api/v1/announcements/a1/attachments/f1/download",
    },
  ],
  ...overrides,
});

async function pick(select: RegExp, option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: select }));
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

const me = (role: string, memberships: unknown[] = []) =>
  envelope({ id: role === "MENTOR" ? "mentor-1" : "admin-1", role, memberships });

describe("AnnouncementsScreen for admins", () => {
  it("lists announcements with their audience and files", async () => {
    mockApi({
      "GET /announcements": page([
        announcement(),
        announcement({ id: "a2", title: "Draft notice", status: "DRAFT", publishedAt: null }),
      ]),
      "GET /me": me("SUPERADMIN"),
      "GET /admin/cohorts": envelope([{ id: "c1", name: "Cohort 2026", status: "ONGOING" }]),
      "GET /admin/tracks": envelope([{ id: "t1", name: "Design", status: "ACTIVE" }]),
    });
    renderWithClient(
      <AnnouncementsScreen sender="admin" description="" emptyDescription="Nothing yet." />,
    );

    const card = (await screen.findByRole("heading", { name: "Welcome back" })).closest("article")!;
    expect(await within(card).findByText("Design track · Cohort 2026")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /timetable\.pdf/ })).toHaveAttribute(
      "href",
      "/api/backend/announcements/a1/attachments/f1/download",
    );

    expect(screen.getByRole("heading", { name: "Draft notice" })).toBeInTheDocument();
  });

  it("shows only drafts on the Drafts tab", async () => {
    window.history.replaceState(null, "", "?tab=drafts");
    mockApi({
      "GET /announcements": page([
        announcement(),
        announcement({ id: "a2", title: "Draft notice", status: "DRAFT", publishedAt: null }),
      ]),
      "GET /me": me("SUPERADMIN"),
      "GET /admin/cohorts": envelope([]),
      "GET /admin/tracks": envelope([]),
    });
    renderWithClient(
      <AnnouncementsScreen sender="admin" description="" emptyDescription="Nothing yet." />,
    );

    expect(await screen.findByRole("heading", { name: "Draft notice" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Welcome back" })).not.toBeInTheDocument();
    window.history.replaceState(null, "", "/");
  });

  it("saves a draft for a whole cohort", async () => {
    const api = mockApi({
      "GET /announcements": page([]),
      "GET /me": me("SUPERADMIN"),
      "GET /admin/cohorts": envelope([{ id: "c1", name: "Cohort 2026", status: "ONGOING" }]),
      "GET /admin/tracks": envelope([{ id: "t1", name: "Design", status: "ACTIVE" }]),
      "POST /announcements": envelope(announcement({ id: "new", status: "DRAFT" })),
    });
    renderWithClient(
      <AnnouncementsScreen sender="admin" description="" emptyDescription="Nothing yet." />,
    );

    await userEvent.click(await screen.findByRole("button", { name: "New announcement" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/Title/), "Holiday");
    await userEvent.type(within(dialog).getByPlaceholderText("Write your announcement"), "No class Friday.");
    await pick(/Cohort/, "Cohort 2026");
    await pick(/Audience/, "Whole cohort");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save as draft" }));

    await waitFor(() =>
      expect(api.bodies("POST /announcements")).toEqual([
        { title: "Holiday", description: "No class Friday.", cohortId: "c1", scope: "COHORT" },
      ]),
    );
    expect(api.fetchMock.mock.calls.some(([url]) => String(url).includes("/publish"))).toBe(false);
  });
});

describe("AnnouncementsScreen for mentors", () => {
  it("publishes to the mentor's own track", async () => {
    const api = mockApi({
      "GET /announcements": page([]),
      "GET /me": me("MENTOR", [
        { cohort: { id: "c1", name: "Cohort 2026" }, track: { id: "t2", name: "Frontend" } },
      ]),
      "POST /announcements": envelope(announcement({ id: "new", status: "DRAFT" })),
      "POST /announcements/new/publish": envelope(announcement({ id: "new" })),
    });
    renderWithClient(
      <AnnouncementsScreen sender="mentor" description="" emptyDescription="Nothing yet." />,
    );

    await userEvent.click(await screen.findByRole("button", { name: "New announcement" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/Title/), "Standup");
    await userEvent.type(within(dialog).getByPlaceholderText("Write your announcement"), "10am.");
    expect(
      await within(dialog).findByRole("combobox", { name: /Audience/ }),
    ).toHaveTextContent("Frontend track");
    await userEvent.click(within(dialog).getByRole("button", { name: "Publish now" }));

    await waitFor(() => expect(api.bodies("POST /announcements/new/publish")).toHaveLength(1));
    expect(api.bodies("POST /announcements")[0]).toMatchObject({
      cohortId: "c1",
      scope: "TRACK",
      trackId: "t2",
    });
    expect(api.urls("GET /admin/cohorts")).toEqual([]);
  });
});
