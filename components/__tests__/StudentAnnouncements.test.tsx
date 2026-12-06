import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";

import { envelope, mockApi, renderWithClient, reply } from "@/test/utils";

const search = vi.hoisted(() => ({ current: "tab=announcements" }));
const params = vi.hoisted(() => ({ announcementId: "ann-1" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search.current),
  useParams: () => params,
  usePathname: () => "/student/notifications",
}));

const { default: NotificationsPage } = await import("@/app/student/notifications/page");
const { default: AnnouncementPage } = await import(
  "@/app/student/notifications/announcements/[announcementId]/page"
);

/* An announcement as the API returns it. */
function announcement(
  id: string,
  title: string,
  authorRole: "SUPERADMIN" | "INSTRUCTOR" | "MENTOR",
  [firstName, lastName]: [string, string],
  publishedAt: string,
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    title,
    description: `${title} details.\n\nSecond paragraph.`,
    status: "PUBLISHED",
    scope: "COHORT",
    cohortId: "co-1",
    trackId: null,
    authorId: `author-${id}`,
    authorRole,
    author: { id: `author-${id}`, firstName, lastName, role: authorRole },
    publishedAt,
    createdAt: publishedAt,
    updatedAt: publishedAt,
    links: [],
    attachments: [],
    ...extra,
  };
}

const welcome = announcement("ann-1", "Welcome to Cohort 3", "SUPERADMIN", ["Amaka", "Obi"], "2026-12-01T09:00:00.000Z", {
  links: [{ id: "l1", label: "Orientation slides", url: "https://example.com/slides" }],
  attachments: [
    {
      id: "f1",
      fileName: "handbook.pdf",
      mimeType: "application/pdf",
      sizeBytes: 2048,
      createdAt: "2026-12-01T09:00:00.000Z",
      downloadUrl: "/api/v1/announcements/ann-1/attachments/f1/download",
    },
  ],
});
const mentorNote = announcement("ann-2", "Office hours moved", "MENTOR", ["Tobi", "Lade"], "2026-12-02T09:00:00.000Z");

/* Publishing sends each student an inbox notification linked to the announcement. */
function inboxFor(id: string, isRead: boolean) {
  return {
    id: `n-${id}`,
    title: "New announcement",
    body: "",
    type: "GENERAL",
    entityType: "ANNOUNCEMENT",
    entityId: id,
    data: {},
    isRead,
    createdAt: "2026-12-02T09:00:00.000Z",
  };
}

function routes(notifications = [inboxFor("ann-1", false), inboxFor("ann-2", true)]) {
  return {
    "GET /announcements": envelope({
      items: [welcome, mentorNote],
      page: 1,
      limit: 100,
      total: 2,
      totalPages: 1,
    }),
    "GET /announcements/ann-1": envelope(welcome),
    "GET /announcements/gone": reply(404, { success: false, message: "Not found" }),
    "GET /notifications": {
      success: true,
      data: notifications,
      metadata: { unreadCount: notifications.filter((item) => !item.isRead).length },
    },
    "PATCH /notifications/n-ann-1/read": envelope(null),
  };
}

beforeEach(() => {
  search.current = "tab=announcements";
  params.announcementId = "ann-1";
});

describe("student announcements", () => {
  it("lists the API's announcements, newest first, with each sender's role", async () => {
    mockApi(routes());
    renderWithClient(<NotificationsPage />);

    const mentor = (await screen.findByText("Office hours moved")).closest("a") as HTMLElement;
    expect(within(mentor).getByText("Tobi Lade")).toBeInTheDocument();
    expect(within(mentor).getByText(/Mentor/)).toBeInTheDocument();

    const coordinator = screen.getByText("Welcome to Cohort 3").closest("a") as HTMLElement;
    expect(within(coordinator).getByText(/Program coordinator/)).toBeInTheDocument();
    expect(coordinator).toHaveAttribute("href", "/student/notifications/announcements/ann-1");
    expect(within(coordinator).getByLabelText("Has attachment")).toBeInTheDocument();

    /* Newest first. */
    const titles = screen.getAllByRole("link").map((link) => link.textContent ?? "");
    expect(titles.findIndex((text) => text.includes("Office hours moved"))).toBeLessThan(
      titles.findIndex((text) => text.includes("Welcome to Cohort 3")),
    );
  });

  it("opens an announcement with its links and attachment, and marks its notification read", async () => {
    const api = mockApi(routes());
    renderWithClient(<AnnouncementPage />);

    expect(await screen.findByRole("heading", { name: "Welcome to Cohort 3" })).toBeInTheDocument();
    expect(screen.getByText("Amaka Obi")).toBeInTheDocument();
    expect(screen.getByText("Second paragraph.")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Orientation slides/ })).toHaveAttribute(
      "href",
      "https://example.com/slides",
    );
    /* Downloads go through the API proxy, so the student's session goes with them. */
    expect(screen.getByRole("link", { name: "Download handbook.pdf" })).toHaveAttribute(
      "href",
      "/api/backend/announcements/ann-1/attachments/f1/download",
    );

    await waitFor(() =>
      expect(api.bodies("PATCH /notifications/n-ann-1/read")).toHaveLength(1),
    );
  });

  it("doesn't mark anything when the announcement's notification is already read", async () => {
    const api = mockApi(routes([inboxFor("ann-1", true)]));
    renderWithClient(<AnnouncementPage />);

    await screen.findByRole("heading", { name: "Welcome to Cohort 3" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(api.bodies("PATCH /notifications/n-ann-1/read")).toHaveLength(0);
  });

  it("says when an announcement is gone", async () => {
    params.announcementId = "gone";
    mockApi(routes());
    renderWithClient(<AnnouncementPage />);

    expect(
      await screen.findByText("This announcement is no longer available"),
    ).toBeInTheDocument();
  });
});
