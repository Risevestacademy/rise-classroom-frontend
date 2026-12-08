import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";

import { mockApi, renderWithClient, reply } from "@/test/utils";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/profile/personal/password",
}));

const { ChangePassword } = await import("@/components/profile/ChangePassword");
const { default: InstructorPasswordPage } = await import(
  "@/app/instructor/profile/password/page"
);

const route = "POST /auth/change-password";

async function fillForm(user: ReturnType<typeof renderWithClient>["user"]) {
  await user.type(screen.getByLabelText("Current password"), "Old-pass1");
  await user.type(screen.getByLabelText("New password"), "NewPass123");
  await user.type(screen.getByLabelText("Confirm new password"), "NewPass123");
}

describe.each([
  ["shared form", () => <ChangePassword />],
  ["instructor page", () => <InstructorPasswordPage />],
])("change password (%s)", (_name, renderForm) => {
  it("keeps Update password off until the form is complete", async () => {
    mockApi({});
    const { user } = renderWithClient(renderForm());
    const submit = screen.getByRole("button", { name: "Update password" });

    expect(submit).toBeDisabled();
    await fillForm(user);
    expect(submit).toBeEnabled();
  });

  it("sends the current and new password, then clears the form", async () => {
    const api = mockApi({ [route]: { success: true, message: "Password changed" } });
    const { user } = renderWithClient(renderForm());

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByText("Password updated")).toBeInTheDocument();
    expect(api.bodies(route)).toEqual([
      { currentPassword: "Old-pass1", newPassword: "NewPass123" },
    ]);
    expect(screen.getByLabelText("Current password")).toHaveValue("");
    expect(screen.getByLabelText("New password")).toHaveValue("");
  });

  it("points at the current password when it's wrong", async () => {
    mockApi({
      [route]: reply(400, { message: "Invalid password", code: "INVALID_PASSWORD" }),
    });
    const { user } = renderWithClient(renderForm());

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(
      await screen.findByText("That isn't your current password."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Current password")).toHaveValue("Old-pass1");

    await user.type(screen.getByLabelText("Current password"), "x");
    expect(screen.queryByText("That isn't your current password.")).not.toBeInTheDocument();
  });

  it("shows other failures for the whole form", async () => {
    mockApi({
      [route]: reply(400, { message: "Password too short", code: "PASSWORD_TOO_SHORT" }),
    });
    const { user } = renderWithClient(renderForm());

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Password too short");
  });
});
