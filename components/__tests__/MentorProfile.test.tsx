import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";

import { SettingsProvider } from "@/components/settings/SettingsContext";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

const navigate = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigate, replace: vi.fn() }),
  usePathname: () => "/mentor/profile",
}));

const { default: MentorProfilePage } = await import("@/app/mentor/profile/page");
const { default: MentorPasswordPage } = await import(
  "@/app/mentor/profile/password/page"
);

const me = {
  id: "m-1",
  firstName: "Amara",
  lastName: "Obi",
  displayName: "Amy",
  phoneNumber: "+2348012345678",
  location: null,
  description: null,
  email: "amara@example.com",
  image: null,
  role: "MENTOR",
  status: "ACTIVE",
  onboardedAt: null,
  createdAt: "2026-09-01T00:00:00.000Z",
  organization: { id: "o1", name: "Rise" },
  memberships: [],
};

describe("mentor profile", () => {
  it("shows the mentor's personal information and links to their password page", async () => {
    mockApi({ "GET /me": envelope(me) });
    renderWithClient(
      <SettingsProvider>
        <MentorProfilePage />
      </SettingsProvider>,
    );

    expect(await screen.findByText("Amara Obi")).toBeInTheDocument();
    expect(screen.getAllByText("Amy").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Password/ })).toHaveAttribute(
      "href",
      "/mentor/profile/password",
    );
  });

  it("takes the password page back to the mentor's profile", async () => {
    const { user } = renderWithClient(<MentorPasswordPage />);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(navigate).toHaveBeenCalledWith("/mentor/profile");
  });
});
