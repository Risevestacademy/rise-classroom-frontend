import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";

import { HelpCenter, supportEmail } from "@/components/help/HelpCenter";
import { ProfileMenu } from "@/components/ProfileMenu";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/help",
}));

vi.mock("@/components/PushNotifications", () => ({
  usePushMenuItem: () => null,
}));

const faqs = [
  { question: "How do I invite students?", answer: "Go to Students and click Invite students." },
  { question: "How do I set up a new cohort?", answer: "Go to Cohorts and click Create cohort." },
];

const noFeedback = envelope({ total: 0, page: 1, limit: 5, totalPages: 1, feedbacks: [] });

describe("help center", () => {
  it("narrows the answers to what's searched for", async () => {
    mockApi({ "GET /feedback": noFeedback });
    const { user } = renderWithClient(<HelpCenter faqs={faqs} />);

    await user.type(screen.getByPlaceholderText("Search for an answer"), "cohort");
    expect(screen.getByText("How do I set up a new cohort?")).toBeInTheDocument();
    expect(screen.queryByText("How do I invite students?")).not.toBeInTheDocument();

    await user.clear(screen.getByPlaceholderText("Search for an answer"));
    await user.type(screen.getByPlaceholderText("Search for an answer"), "refund");
    expect(screen.getByText(/No answers match/)).toBeInTheDocument();
  });

  it("offers the feedback forms and the support email", async () => {
    mockApi({ "GET /feedback": noFeedback });
    const { user } = renderWithClient(<HelpCenter faqs={faqs} />);

    expect(screen.getByRole("link", { name: new RegExp(supportEmail) })).toHaveAttribute(
      "href",
      "mailto:support@riseclassroom.com",
    );

    await user.click(screen.getByRole("button", { name: "Report a problem" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("lists the feedback the person has sent", async () => {
    mockApi({
      "GET /feedback": envelope({
        total: 1,
        page: 1,
        limit: 5,
        totalPages: 1,
        feedbacks: [
          {
            id: "f1",
            userId: "u1",
            organizationId: "o1",
            type: "REPORT_PROBLEM",
            category: "Bug",
            description: "The calendar doesn't load.",
            overallExperience: null,
            attachmentUrl: null,
            createdAt: "2026-12-01T10:00:00.000Z",
            updatedAt: "2026-12-01T10:00:00.000Z",
          },
        ],
      }),
    });
    renderWithClient(<HelpCenter faqs={faqs} />);

    const sent = screen.getByRole("region", { name: "Your feedback" });
    expect(await within(sent).findByText("The calendar doesn't load.")).toBeInTheDocument();
    expect(within(sent).getByText("Problem")).toBeInTheDocument();
  });

  it("says when nothing has been sent yet", async () => {
    mockApi({ "GET /feedback": noFeedback });
    renderWithClient(<HelpCenter faqs={faqs} />);

    expect(await screen.findByText(/You haven't sent any feedback yet/)).toBeInTheDocument();
  });
});

describe("account menu help center link", () => {
  const signedIn = {
    user: { id: "u1", name: "Ada Admin", email: "ada@x.com", role: "SUPERADMIN", image: null },
    session: { id: "s1" },
  };

  async function openHelpMenu(basePath: string) {
    mockApi({ "GET /auth/get-session": signedIn });
    const { user } = renderWithClient(<ProfileMenu basePath={basePath} />);
    await user.click(await screen.findByRole("button", { name: /Ada Admin/ }));
    await user.hover(await screen.findByRole("menuitem", { name: /Help & Feedback/ }));
    await screen.findByRole("menuitem", { name: "Report a problem" });
  }

  it("goes to the area's help center", async () => {
    await openHelpMenu("/mentor");
    expect(screen.getByRole("menuitem", { name: "Help center" })).toHaveAttribute(
      "href",
      "/mentor/settings/help",
    );
  });

  it("isn't offered to the platform admin", async () => {
    await openHelpMenu("/platform-admin");
    expect(screen.queryByRole("menuitem", { name: "Help center" })).not.toBeInTheDocument();
  });

});
