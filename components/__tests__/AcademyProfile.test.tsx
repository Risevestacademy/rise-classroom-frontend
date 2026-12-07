import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";

import { AcademyProfile } from "@/components/profile/AcademyProfile";
import { SettingsProvider } from "@/components/settings/SettingsContext";
import { SidebarOrganization } from "@/components/SidebarOrganization";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

const academy = {
  id: "org-1",
  name: "Risevest Academy",
  slug: "risevest-academy",
  status: "ACTIVE",
  logo: null,
  createdAt: "2026-11-04T18:07:52.731Z",
  updatedAt: "2026-11-04T18:07:52.731Z",
};
const logoUrl = "https://res.cloudinary.com/demo/logo.webp";

describe("AcademyProfile", () => {
  it("uploads a new logo", async () => {
    const api = mockApi({
      "GET /admin/organization": envelope(academy),
      "PATCH /admin/organization": envelope({ ...academy, logo: logoUrl }),
    });
    const { user } = renderWithClient(
      <SettingsProvider>
        <AcademyProfile />
      </SettingsProvider>,
    );

    await user.click(
      await screen.findByRole("button", { name: "Edit academy profile" }),
    );
    expect(screen.getByRole("button", { name: "Update" })).toBeDisabled();

    const file = new File(["logo"], "logo.png", { type: "image/png" });
    await user.upload(screen.getByLabelText("Upload an image"), file);
    await user.click(screen.getByRole("button", { name: "Update" }));

    await vi.waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    const [body] = api.bodies("PATCH /admin/organization") as FormData[];
    expect((body.get("logo") as File).name).toBe("logo.png");
  });
});

describe("SidebarOrganization", () => {
  it("shows the academy's name from the session", async () => {
    mockApi({
      "GET /auth/get-session": {
        user: {
          id: "u-1",
          role: "STUDENT",
          organizationId: "org-1",
          organizationName: "Risevest Academy",
          organizationLogo: logoUrl,
        },
        session: {},
      },
    });
    renderWithClient(<SidebarOrganization />);

    expect(await screen.findByText("Risevest Academy")).toBeInTheDocument();
  });
});
