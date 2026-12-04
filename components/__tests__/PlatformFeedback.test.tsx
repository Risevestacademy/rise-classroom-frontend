import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";

import { Feedback } from "@/app/platform-admin/feedback/Feedback";
import { pageSizes } from "@/components/ui/pagination";
import { feedbackFirstPage, type FeedbackRecord } from "@/lib/feedback";
import { envelope, mockApi, renderWithClient, reply } from "@/test/utils";

vi.mock("next/navigation", () => ({
  usePathname: () => "/platform-admin/feedback",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

/* The top nav brings the session's profile menu along; it doesn't matter here. */
vi.mock("@/components/platform-admin/PlatformTopNav", () => ({
  PlatformTopNav: () => null,
}));

function feedback(
  id: string,
  overrides: Partial<FeedbackRecord> = {},
): FeedbackRecord {
  return {
    id,
    userId: `user-${id}`,
    organizationId: null,
    type: "REPORT_PROBLEM",
    category: "Bug",
    description: `Problem ${id}`,
    overallExperience: null,
    attachmentUrl: null,
    createdAt: "2026-11-29T10:00:00.000Z",
    updatedAt: "2026-11-29T10:00:00.000Z",
    user: {
      id: `user-${id}`,
      name: `Ada ${id}`,
      email: `${id}@example.com`,
      role: "STUDENT",
    },
    ...overrides,
  };
}

const records = [
  feedback("1", {
    attachmentUrl: "https://res.cloudinary.com/demo/shot.png",
    organizationId: "org-1",
    organization: { id: "org-1", name: "Lagos Code Academy", slug: "lagos-code-academy" },
  }),
  feedback("2", {
    type: "SUGGEST_IMPROVEMENT",
    category: "Feature request",
    description: "Keyboard shortcuts",
  }),
  feedback("3", {
    type: "SHARE_EXPERIENCE",
    category: "Mentorship",
    description: "Great mentors",
    overallExperience: "EXCELLENT",
    user: { id: "user-3", name: "Tobi Lade", email: "tobi@example.com", role: "PLATFORM_ADMIN" },
  }),
];

/* The feedback endpoint, filtering and paging the records like the API. */
function feedbackRoute(list: FeedbackRecord[] = records) {
  return (_body: unknown, url: URL) => {
    const type = url.searchParams.get("type");
    const page = Number(url.searchParams.get("page") ?? 1);
    const limit = Number(url.searchParams.get("limit") ?? 20);
    const matching = type ? list.filter((record) => record.type === type) : list;
    return envelope({
      total: matching.length,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(matching.length / limit)),
      feedbacks: matching.slice((page - 1) * limit, page * limit),
    });
  };
}

function table() {
  return screen.getByRole("table");
}

describe("Platform admin feedback", () => {
  it("prefetches the same first page the table asks for", () => {
    expect(feedbackFirstPage.limit).toBe(pageSizes[0]);
  });

  it("counts everything and each type", async () => {
    mockApi({ "GET /platform/feedback": feedbackRoute() });
    renderWithClient(<Feedback />);

    const card = async (title: string) =>
      (await screen.findByText(title)).parentElement as HTMLElement;

    expect(await within(await card("Total feedback")).findByText("3")).toBeInTheDocument();
    expect(await within(await card("Problems reported")).findByText("1")).toBeInTheDocument();
    expect(await within(await card("Experiences shared")).findByText("1")).toBeInTheDocument();
  });

  it("shows each submission's academy, and -- for a sender outside one", async () => {
    mockApi({ "GET /platform/feedback": feedbackRoute() });
    renderWithClient(<Feedback />);

    const row = (await within(table()).findByText("Ada 1")).closest("tr") as HTMLElement;
    expect(within(row).getByText("Lagos Code Academy")).toBeInTheDocument();
    const outside = within(table()).getByText("Tobi Lade").closest("tr") as HTMLElement;
    expect(within(outside).getAllByText("--").length).toBeGreaterThan(0);
  });

  it("lists each submission with its sender, type and topic", async () => {
    mockApi({ "GET /platform/feedback": feedbackRoute() });
    renderWithClient(<Feedback />);

    const row = (await within(table()).findByText("Ada 2")).closest("tr") as HTMLElement;
    expect(within(row).getByText("2@example.com")).toBeInTheDocument();
    expect(within(row).getByText("Suggestion")).toBeInTheDocument();
    expect(within(row).getByText("Feature request")).toBeInTheDocument();
    expect(within(row).getByText("Keyboard shortcuts")).toBeInTheDocument();

    /* The row shows the rating's face and word, then the comment in quotes. */
    const experience = within(table()).getByText("Tobi Lade").closest("tr") as HTMLElement;
    expect(within(experience).getByText("Excellent")).toBeInTheDocument();
    const comment = within(experience).getByText("Great mentors");
    expect(comment.parentElement).toHaveTextContent("“Great mentors”");
  });

  it("names an experience's rating in its row when it has no comment", async () => {
    const silent = feedback("4", {
      type: "SHARE_EXPERIENCE",
      category: "Community",
      description: "",
      overallExperience: "GOOD",
    });
    mockApi({ "GET /platform/feedback": feedbackRoute([silent]) });
    renderWithClient(<Feedback />);

    const row = (await within(table()).findByText("Ada 4")).closest("tr") as HTMLElement;
    expect(within(row).getByText("Good")).toBeInTheDocument();
  });

  it("asks the API for one type when a filter tab is picked", async () => {
    const api = mockApi({ "GET /platform/feedback": feedbackRoute() });
    const { user } = renderWithClient(<Feedback />);
    await within(table()).findByText("Ada 1");

    await user.click(screen.getByRole("tab", { name: "Suggestions" }));

    expect(await within(table()).findByText("Keyboard shortcuts")).toBeInTheDocument();
    expect(within(table()).queryByText("Problem 1")).not.toBeInTheDocument();
    const filtered = api.urls("GET /platform/feedback").find(
      (url) =>
        url.searchParams.get("type") === "SUGGEST_IMPROVEMENT" &&
        url.searchParams.get("limit") === String(pageSizes[0]),
    );
    expect(filtered?.searchParams.get("page")).toBe("1");
  });

  it("opens a submission's details with its screenshot", async () => {
    mockApi({ "GET /platform/feedback": feedbackRoute() });
    const { user } = renderWithClient(<Feedback />);

    await user.click(await screen.findByRole("button", { name: "View feedback from Ada 1" }));

    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText("Feedback details")).toBeInTheDocument();
    expect(within(panel).getByText("1@example.com · Student")).toBeInTheDocument();
    expect(within(panel).getByText("Problem 1")).toBeInTheDocument();
    expect(within(panel).getByText("Lagos Code Academy")).toBeInTheDocument();
    expect(within(panel).getByRole("img", { name: "Screenshot attached by Ada 1" })).toHaveAttribute(
      "src",
      "https://res.cloudinary.com/demo/shot.png",
    );
  });

  it("shows an experience's rating in its details", async () => {
    mockApi({ "GET /platform/feedback": feedbackRoute() });
    const { user } = renderWithClient(<Feedback />);

    await user.click(await screen.findByRole("button", { name: "View feedback from Tobi Lade" }));

    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText("Overall experience")).toBeInTheDocument();
    expect(within(panel).getByText("Excellent")).toBeInTheDocument();
    expect(within(panel).getByText("tobi@example.com · Platform admin")).toBeInTheDocument();
  });

  it("pages through the API's results", async () => {
    const many = Array.from({ length: 12 }, (_, index) => feedback(String(index + 1)));
    mockApi({ "GET /platform/feedback": feedbackRoute(many) });
    const { user } = renderWithClient(<Feedback />);

    expect(await within(table()).findByText("Ada 1")).toBeInTheDocument();
    expect(within(table()).queryByText("Ada 11")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next page" }));

    expect(await within(table()).findByText("Ada 11")).toBeInTheDocument();
    expect(within(table()).queryByText("Ada 1")).not.toBeInTheDocument();
  });

  it("says so when there's no feedback yet", async () => {
    mockApi({ "GET /platform/feedback": feedbackRoute([]) });
    renderWithClient(<Feedback />);

    expect(await screen.findByText("No feedback yet")).toBeInTheDocument();
  });

  it("offers a retry when the list fails to load", async () => {
    mockApi({ "GET /platform/feedback": reply(500, { success: false, message: "down" }) });
    renderWithClient(<Feedback />);

    expect(await screen.findByText("We couldn't load the feedback.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
