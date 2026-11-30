import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { mockApi, renderWithClient } from "@/test/utils";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const { AnnouncementsScreen } = await import(
  "@/components/announcements/AnnouncementsScreen"
);

describe("AnnouncementsScreen for mentors", () => {
  it("sends to the mentor's students without asking for an audience", async () => {
    const api = mockApi({});
    renderWithClient(
      <AnnouncementsScreen
        description="Share updates with your students and review what has been sent."
        emptyDescription="Announcements you publish to your students will show here."
        fixedAudience={{ type: "MENTEES" }}
      />,
    );

    expect(screen.getByText("Announcements you publish to your students will show here.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Audience")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Date range")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "New announcement" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("My students")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /select audience/i })).not.toBeInTheDocument();

    expect(api.fetchMock).not.toHaveBeenCalled();
  });
});
