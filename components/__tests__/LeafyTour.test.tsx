import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { AuthUser, SessionResponse } from "@/lib/auth";
import { sessionQuery } from "@/lib/session-query";

const companion = vi.hoisted(() => ({
  planted: true,
  quiet: false,
  growth: 0,
}));

vi.mock("@/components/mascot/Companion", () => ({
  useOptionalCompanion: () => companion,
}));
/* The real mascot animates with browser APIs the test DOM doesn't have. */
vi.mock("@/components/mascot/InteractiveMascot", () => ({
  InteractiveMascot: ({ label }: { label: string }) => <span>{label}</span>,
}));

const { LeafyTour, leafyTours } = await import("@/components/tour/LeafyTour");
type TourName = keyof typeof leafyTours;

const user = { id: "student-1", role: "STUDENT" } as AuthUser;
const tourNames = Object.keys(leafyTours) as TourName[];

function renderPage(tour: TourName) {
  const client = new QueryClient();
  client.setQueryData(sessionQuery().queryKey, { user } as SessionResponse);
  render(
    <QueryClientProvider client={client}>
      {leafyTours[tour].map((step) => (
        <div key={step.target} data-tour={step.target} />
      ))}
      <LeafyTour tour={tour} />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const tour = () => screen.queryByRole("dialog");
const settle = () => new Promise((resolve) => setTimeout(resolve, 800));

beforeEach(() => {
  localStorage.clear();
  Object.assign(companion, { planted: true, quiet: false });
  window.scrollTo = vi.fn();
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
});

describe("Leafy's page tours", () => {
  it("has Leafy introduce itself on the dashboard", async () => {
    renderPage("dashboard");

    expect(
      await screen.findByRole("dialog", { name: "Hi, I’m Leafy!" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Leafy, your learning companion"),
    ).toBeInTheDocument();
  });

  it.each(tourNames)(
    "walks through the %s tour and remembers it was finished",
    async (name) => {
      const steps = leafyTours[name];
      const events = renderPage(name);

      expect(
        await screen.findByRole("dialog", { name: steps[0]!.title }),
      ).toBeInTheDocument();
      expect(screen.getByText(`1 of ${steps.length}`)).toBeInTheDocument();

      for (let step = 1; step < steps.length; step += 1) {
        await events.keyboard("{ArrowRight}");
      }
      expect(
        screen.getByRole("dialog", { name: steps.at(-1)!.title }),
      ).toBeInTheDocument();

      await events.click(screen.getByRole("button", { name: "Done" }));
      expect(tour()).not.toBeInTheDocument();
      expect(localStorage.getItem(`${name}-tour-seen:student-1`)).toBe("1");
    },
  );

  it("remembers each page's tour on its own", async () => {
    localStorage.setItem("dashboard-tour-seen:student-1", "1");
    renderPage("assignments");

    expect(
      await screen.findByRole("dialog", { name: "All your assignments" }),
    ).toBeInTheDocument();
  });

  it("stays closed once seen, while Leafy is quiet, or before Leafy is planted", async () => {
    localStorage.setItem("live-tour-seen:student-1", "1");
    renderPage("live");
    await settle();
    expect(tour()).not.toBeInTheDocument();

    localStorage.clear();
    companion.quiet = true;
    renderPage("live");
    await settle();
    expect(tour()).not.toBeInTheDocument();

    companion.quiet = false;
    companion.planted = false;
    renderPage("live");
    await settle();
    expect(tour()).not.toBeInTheDocument();
  });

  it("is remembered when skipped with Escape", async () => {
    const events = renderPage("calendar");
    await screen.findByRole("dialog", { name: "Your month at a glance" });

    await events.keyboard("{Escape}");
    expect(tour()).not.toBeInTheDocument();
    expect(localStorage.getItem("calendar-tour-seen:student-1")).toBe("1");
  });
});
