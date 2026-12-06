import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { AuthUser, SessionResponse } from "@/lib/auth";
import { sessionQuery } from "@/lib/session-query";

const companion = vi.hoisted(() => ({
  planted: true,
  quiet: false,
  growth: 0,
}));
const push = vi.hoisted(() => vi.fn());

vi.mock("@/components/mascot/Companion", () => ({
  useOptionalCompanion: () => companion,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
}));
/* The real mascot animates with browser APIs the test DOM doesn't have. */
vi.mock("@/components/mascot/InteractiveMascot", () => ({
  InteractiveMascot: ({ label }: { label: string }) => <span>{label}</span>,
}));

const { LeafyTour, leafyTours } = await import("@/components/tour/LeafyTour");
const { leafyTourPages, startLeafyTour } = await import("@/lib/leafy-tour-run");
type TourName = keyof typeof leafyTours;

const user = { id: "student-1", role: "STUDENT" } as AuthUser;
const runKey = "leafy-tour-run";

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

/* As if the tour had already reached `tour`'s page. */
function runAt(tour: TourName) {
  sessionStorage.setItem(runKey, tour);
}

const tour = () => screen.queryByRole("dialog");
const settle = () => new Promise((resolve) => setTimeout(resolve, 800));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  push.mockReset();
  Object.assign(companion, { planted: true, quiet: false });
  window.scrollTo = vi.fn();
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
});

describe("Leafy's full tour", () => {
  it("starts by itself on the dashboard once, right after a new student meets Leafy", async () => {
    renderPage("dashboard");

    expect(await screen.findByRole("dialog", { name: "Hi, I’m Leafy!" })).toBeInTheDocument();
    expect(screen.getByText("Leafy, your learning companion")).toBeInTheDocument();
    /* Seen as soon as it starts, so leaving halfway doesn't bring it back. */
    expect(localStorage.getItem("leafy-tour-seen:student-1")).toBe("1");
  });

  it("doesn't start by itself on any other page", async () => {
    renderPage("assignments");
    await settle();
    expect(tour()).not.toBeInTheDocument();
  });

  it.each(leafyTourPages.slice(0, -1).map((page, at) => [page.tour, leafyTourPages[at + 1]!] as const))(
    "walks through the %s part, then moves on to the next page",
    async (name, next) => {
      runAt(name);
      const steps = leafyTours[name];
      const events = renderPage(name);

      expect(await screen.findByRole("dialog", { name: steps[0]!.title })).toBeInTheDocument();
      expect(screen.getByText(`1 of ${steps.length}`)).toBeInTheDocument();
      for (let step = 1; step < steps.length; step += 1) {
        await events.keyboard("{ArrowRight}");
      }

      await events.click(screen.getByRole("button", { name: `Next: ${next.label}` }));
      expect(tour()).not.toBeInTheDocument();
      expect(sessionStorage.getItem(runKey)).toBe(next.tour);
      expect(push).toHaveBeenCalledWith(next.href);
    },
  );

  it("waits for the page's data to load before it opens", async () => {
    runAt("assignments");
    let finishLoading = () => {};
    const client = new QueryClient();
    client.setQueryData(sessionQuery().queryKey, { user } as SessionResponse);
    /* The page's data, still on its way. */
    void client.fetchQuery({
      queryKey: ["page-data"],
      queryFn: () => new Promise<string>((resolve) => (finishLoading = () => resolve("loaded"))),
    });
    render(
      <QueryClientProvider client={client}>
        {leafyTours.assignments.map((step) => (
          <div key={step.target} data-tour={step.target} />
        ))}
        <LeafyTour tour="assignments" />
      </QueryClientProvider>,
    );

    await settle();
    expect(tour()).not.toBeInTheDocument();

    act(() => finishLoading());
    expect(
      await screen.findByRole("dialog", { name: leafyTours.assignments[0]!.title }),
    ).toBeInTheDocument();
  });

  it("ends on the calendar with Done", async () => {
    runAt("calendar");
    const steps = leafyTours.calendar;
    const events = renderPage("calendar");

    await screen.findByRole("dialog", { name: steps[0]!.title });
    for (let step = 1; step < steps.length; step += 1) {
      await events.keyboard("{ArrowRight}");
    }
    await events.click(screen.getByRole("button", { name: "Done" }));

    expect(tour()).not.toBeInTheDocument();
    expect(sessionStorage.getItem(runKey)).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it("stops the whole tour when skipped with Escape", async () => {
    runAt("learning");
    const events = renderPage("learning");
    await screen.findByRole("dialog", { name: "Your curriculum" });

    await events.keyboard("{Escape}");
    expect(tour()).not.toBeInTheDocument();
    expect(sessionStorage.getItem(runKey)).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it("doesn't start by itself once seen, after the old dashboard tour, while quiet, or before Leafy is planted", async () => {
    localStorage.setItem("leafy-tour-seen:student-1", "1");
    renderPage("dashboard");
    await settle();
    expect(tour()).not.toBeInTheDocument();

    localStorage.clear();
    localStorage.setItem("dashboard-tour-seen:student-1", "1");
    renderPage("dashboard");
    await settle();
    expect(tour()).not.toBeInTheDocument();

    localStorage.clear();
    companion.quiet = true;
    renderPage("dashboard");
    await settle();
    expect(tour()).not.toBeInTheDocument();

    companion.quiet = false;
    companion.planted = false;
    renderPage("dashboard");
    await settle();
    expect(tour()).not.toBeInTheDocument();
  });

  it("starts again from Leafy's button, even after it was seen and while quiet", async () => {
    localStorage.setItem("leafy-tour-seen:student-1", "1");
    companion.quiet = true;
    renderPage("dashboard");
    await settle();
    expect(tour()).not.toBeInTheDocument();

    let href = "";
    act(() => {
      href = startLeafyTour();
    });
    expect(href).toBe("/student/dashboard");
    expect(await screen.findByRole("dialog", { name: "Hi, I’m Leafy!" })).toBeInTheDocument();
  });
});
