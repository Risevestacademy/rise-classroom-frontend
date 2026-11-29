import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { InstructorNavProvider } from "@/components/instructor-dashboard/InstructorNavContext";
import {
  InstructorSetupChecklist,
  InstructorSetupProvider,
} from "@/components/instructor-setup/InstructorSetup";
import { curriculumApis } from "@/features/curriculum/api";
import type { Curriculum, CurriculumModule } from "@/features/curriculum/types";
import type { SessionResponse } from "@/lib/auth";
import { sessionQuery } from "@/lib/session-query";

vi.mock("next/navigation", () => ({
  usePathname: () => "/instructor/dashboard",
  useSearchParams: () => new URLSearchParams(),
}));

const api = curriculumApis.instructor;
const user = { id: "instructor-1" } as SessionResponse["user"];
const statusKey = "instructor-setup:instructor-1";

const curriculum = {
  id: "c1",
  title: "Product Design 101",
  publishStatus: "DRAFT",
} as Curriculum;

function draftModule(lessons: number): CurriculumModule {
  return {
    id: "m1",
    status: "DRAFT",
    lessons: Array.from({ length: lessons }, (_, i) => ({ id: `l${i}` })),
  } as CurriculumModule;
}

/* Seeds the curriculum and its modules, so nothing is fetched. */
function renderDashboard({
  curricula = [curriculum],
  modules = [],
}: {
  curricula?: Curriculum[];
  modules?: CurriculumModule[];
} = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(sessionQuery().queryKey, { user } as SessionResponse);
  client.setQueryData(api.queries.list().queryKey, curricula);
  for (const c of curricula) client.setQueryData(api.queries.modules(c.id).queryKey, modules);

  render(
    <QueryClientProvider client={client}>
      <InstructorNavProvider>
        <InstructorSetupProvider>
          <span data-tour="nav:/instructor/curriculum">Curriculum</span>
          <InstructorSetupChecklist />
        </InstructorSetupProvider>
      </InstructorNavProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

beforeEach(() => {
  window.scrollTo = vi.fn();
  window.matchMedia = vi.fn().mockReturnValue({ matches: false });
});

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("Instructor setup guide", () => {
  it("offers the checklist for a curriculum that isn't live yet", async () => {
    renderDashboard();

    expect(
      await screen.findByRole("heading", { name: "Set up your curriculum" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Product Design 101/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start setup" })).toBeInTheDocument();
  });

  it("ticks off what's done and offers to continue", async () => {
    renderDashboard({ modules: [draftModule(2)] });

    expect(await screen.findAllByLabelText("Done")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Continue setup" })).toBeInTheDocument();
  });

  it("starts by pointing at Curriculum", async () => {
    const events = renderDashboard();

    await events.click(await screen.findByRole("button", { name: "Start setup" }));

    expect(
      await screen.findByRole("dialog", { name: "Start with your curriculum" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 of 5")).toBeInTheDocument();
  });

  it("pauses on End tour and can be picked up again", async () => {
    const events = renderDashboard();
    await events.click(await screen.findByRole("button", { name: "Start setup" }));

    await events.click(await screen.findByRole("button", { name: "End tour" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start setup" })).toBeInTheDocument();
    expect(localStorage.getItem(statusKey)).toBeNull();
  });

  it("never comes back once skipped", async () => {
    const events = renderDashboard();
    await events.click(await screen.findByRole("button", { name: "Skip the guide" }));

    expect(
      screen.queryByRole("heading", { name: "Set up your curriculum" }),
    ).not.toBeInTheDocument();
    expect(localStorage.getItem(statusKey)).toBe("dismissed");
  });

  it("isn't offered once a module is live", async () => {
    renderDashboard({
      curricula: [{ ...curriculum, publishStatus: "PUBLISHED" }],
      modules: [{ ...draftModule(1), status: "PUBLISHED", unlocked: true }],
    });

    await waitFor(() => expect(localStorage.getItem(statusKey)).toBe("done"));
    expect(
      screen.queryByRole("heading", { name: "Set up your curriculum" }),
    ).not.toBeInTheDocument();
  });

  it("isn't offered before an admin assigns a curriculum", async () => {
    renderDashboard({ curricula: [] });

    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Set up your curriculum" }),
      ).not.toBeInTheDocument(),
    );
  });
});
