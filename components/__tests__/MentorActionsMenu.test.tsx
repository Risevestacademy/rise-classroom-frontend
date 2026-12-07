import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";

import { MentorActionsMenu } from "@/components/MentorActionsMenu";
import { toMentor } from "@/lib/mentors";
import { envelope, mockApi, renderWithClient, reply } from "@/test/utils";
import { makeUser } from "@/test/fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/mentors",
}));

const superadmin = {
  user: { id: "admin-1", name: "Ada Admin", email: "ada@x.com", role: "SUPERADMIN", image: null },
  session: { id: "s1" },
};

function renderMenu(overrides: Parameters<typeof makeUser>[0], routes = {}) {
  const user = makeUser({ id: "m1", name: "Tola Ade", ...overrides });
  const api = mockApi({ "GET /auth/get-session": superadmin, ...routes });
  const view = renderWithClient(<MentorActionsMenu mentor={toMentor(user)} />);
  return { ...view, api };
}

async function openMenu(user: ReturnType<typeof renderWithClient>["user"]) {
  await user.click(screen.getByRole("button", { name: "Tola Ade actions" }));
  await screen.findByRole("menuitem", { name: /Deactivate/ });
}

describe("mentor and instructor actions menu", () => {
  it.each(["MENTOR", "INSTRUCTOR"] as const)(
    "resends the invite to a %s who hasn't accepted yet",
    async (role) => {
      const { user, api } = renderMenu(
        { role, onboardingStatus: "INVITED" },
        { "POST /admin/users/m1/resend-invite": envelope({}) },
      );
      await openMenu(user);

      await user.click(await screen.findByRole("menuitem", { name: "Resend invite" }));

      expect(await screen.findByRole("menuitem", { name: "Invite resent" })).toBeInTheDocument();
      expect(api.bodies("POST /admin/users/m1/resend-invite")).toHaveLength(1);
    },
  );

  it("leaves it out for someone who has finished onboarding", async () => {
    const { user } = renderMenu({ role: "MENTOR", onboardingStatus: "COMPLETED" });
    await openMenu(user);

    expect(screen.queryByRole("menuitem", { name: "Resend invite" })).not.toBeInTheDocument();
  });

  it("says when the invite couldn't be sent", async () => {
    const { user } = renderMenu(
      { role: "INSTRUCTOR", onboardingStatus: "INVITED" },
      { "POST /admin/users/m1/resend-invite": reply(502, { message: "Email failed" }) },
    );
    await openMenu(user);

    await user.click(await screen.findByRole("menuitem", { name: "Resend invite" }));

    expect(
      await screen.findByRole("menuitem", { name: "We couldn't send the email. Please try again." }),
    ).toBeInTheDocument();
  });
});
