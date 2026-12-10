import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

let pathname = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
}));

const { CookieBanner } = await import("@/components/consent/CookieBanner");

afterEach(() => {
  localStorage.clear();
  pathname = "/";
});

describe("CookieBanner", () => {
  it("asks visitors who haven't chosen yet", () => {
    render(<CookieBanner />);

    expect(screen.getByRole("dialog", { name: "Cookie preferences" })).toBeInTheDocument();
  });

  it("stays off the recorder page, so it isn't filmed in session recordings", () => {
    pathname = "/recorder";
    render(<CookieBanner />);

    expect(screen.queryByRole("dialog", { name: "Cookie preferences" })).not.toBeInTheDocument();
  });
});
