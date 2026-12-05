import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";

import { InvitePeople } from "@/components/live-room/InvitePeople";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

const users = envelope({
  items: [
    { id: "u-1", name: "Ada Obi", email: "ada@example.com", role: "INSTRUCTOR" },
    { id: "u-2", name: "Tola Ade", email: "tola@example.com", role: "STUDENT" },
  ],
  page: 1,
  limit: 20,
  total: 2,
  totalPages: 1,
});

describe("InvitePeople", () => {
  it("leaves out people already in the call and invites the ones picked", async () => {
    mockApi({ "GET /admin/users": users });
    const onInvite = vi.fn(async () => {});
    const { user } = renderWithClient(
      <InvitePeople inRoom={new Set(["u-1"])} onInvite={onInvite} onBack={() => {}} />,
    );

    const tola = await screen.findByRole("checkbox", { name: /Tola Ade/ });
    expect(screen.queryByText("Ada Obi")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Invite people" })).toBeDisabled();

    await user.click(tola);
    await user.click(screen.getByRole("button", { name: "Invite Tola Ade" }));

    expect(onInvite).toHaveBeenCalledWith([{ id: "u-2", name: "Tola Ade", email: "tola@example.com" }]);
  });

  it("loads the next page when the end of the list comes into view", async () => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(private callback: IntersectionObserverCallback) {}
        observe() {
          this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never);
        }
        disconnect() {}
      },
    );
    const page = (n: number, id: string, name: string) =>
      envelope({
        items: [{ id, name, email: `${id}@example.com`, role: "STUDENT" }],
        page: n,
        limit: 20,
        total: 2,
        totalPages: 2,
      });
    const api = mockApi({
      "GET /admin/users": (_body: unknown, url: URL) =>
        url.searchParams.get("page") === "2" ? page(2, "u-4", "Ife Eze") : page(1, "u-3", "Chi Nwa"),
    });
    renderWithClient(<InvitePeople inRoom={new Set()} onInvite={async () => {}} onBack={() => {}} />);

    expect(await screen.findByRole("checkbox", { name: /Ife Eze/ })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Chi Nwa/ })).toBeInTheDocument();
    expect(api.urls("GET /admin/users").map((url) => url.searchParams.get("page"))).toEqual(["1", "2"]);
    vi.unstubAllGlobals();
  });
});
