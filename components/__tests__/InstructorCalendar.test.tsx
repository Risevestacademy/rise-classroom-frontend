import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";

import { CalendarAreaProvider } from "@/components/calendar/CalendarArea";
import { CalendarFilterDialog } from "@/components/calendar/CalendarFilterDialog";
import { EventFormDialog, type EventDraft } from "@/components/calendar/EventFormDialog";
import { noFilters } from "@/lib/calendar";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

const draft: EventDraft = {
  kind: "event",
  title: "",
  date: "2027-01-15",
  endDate: "2027-01-15",
  startTime: "09:00",
  endTime: "10:30",
  allDay: false,
  repeat: null,
  trackIds: [],
  link: "",
  description: "",
  guests: [],
  permissions: { modify: false, invite: false, seeGuests: true },
  notifications: [10],
  color: "#000000",
};

function assignment(trackId: string, trackName: string, cohortId: string) {
  return {
    id: `${trackId}-${cohortId}`,
    instructorId: "instructor-1",
    trackId,
    cohortId,
    cohort: { id: cohortId, name: `Cohort ${cohortId}` },
    track: { id: trackId, name: trackName, description: "", status: "ACTIVE", createdAt: "", updatedAt: "" },
  };
}

/* Two tracks in cohort c1, and one in c2. */
const assignments = envelope([
  assignment("t-front", "Frontend", "c1"),
  assignment("t-back", "Backend", "c1"),
  assignment("t-design", "Design", "c2"),
]);

const student = (id: string, name: string) => ({
  id: `profile-${id}`,
  enrollmentId: `enrollment-${id}`,
  user: { id, name, email: `${id}@example.com`, status: "ACTIVE", onboardingStatus: "COMPLETED" },
});

function renderAsInstructor(routes: Parameters<typeof mockApi>[0] = {}) {
  const api = mockApi({ "GET /instructor/tracks": assignments, ...routes });
  const view = renderWithClient(
    <CalendarAreaProvider area="instructor">
      <EventFormDialog
        open
        onOpenChange={() => {}}
        mode="create"
        initial={draft}
        onSubmit={vi.fn()}
        hasEvents={() => false}
        onLiveSessionCreated={vi.fn()}
        cohortId="c1"
      />
    </CalendarAreaProvider>,
  );
  const adminCalls = () =>
    api.fetchMock.mock.calls
      .map(([input]) => String(input))
      .filter((url) => url.includes("/admin/"));
  return { ...view, api, adminCalls };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("The instructor calendar", () => {
  it("only offers the tracks they teach in the event's cohort, never All tracks", async () => {
    const { user, adminCalls } = renderAsInstructor();

    await user.click(screen.getByRole("combobox", { name: /^Select track/ }));
    const options = (await screen.findAllByRole("option")).map((option) => option.textContent);

    expect(options).toEqual(["Frontend", "Backend"]);
    expect(options).not.toContain("All tracks");
    expect(adminCalls()).toEqual([]);
  });

  it("invites from the students in their tracks, each listed once", async () => {
    const { user, api, adminCalls } = renderAsInstructor({
      "GET /instructor/students": envelope([
        student("s-1", "Ngozi Eze"),
        student("s-2", "Kunle Ade"),
      ]),
    });

    await user.click(screen.getByRole("button", { name: "Add guests" }));

    expect(await screen.findByText("Ngozi Eze")).toBeInTheDocument();
    expect(screen.getAllByText("Kunle Ade")).toHaveLength(1);
    /* One request per track they teach. */
    expect(api.urls("GET /instructor/students")).toHaveLength(3);
    expect(adminCalls()).toEqual([]);
  });

  it("schedules live sessions as an instructor: track meetings only", async () => {
    const { user, adminCalls } = renderAsInstructor();

    await user.click(screen.getByRole("radio", { name: "Live session" }));

    expect(await screen.findByText("Track meeting")).toBeInTheDocument();
    expect(screen.queryByText("One-on-one")).not.toBeInTheDocument();
    expect(adminCalls()).toEqual([]);
  });

  it("filters by the tracks they teach", async () => {
    const api = mockApi({ "GET /instructor/tracks": assignments });
    renderWithClient(
      <CalendarAreaProvider area="instructor">
        <CalendarFilterDialog open onOpenChange={() => {}} value={noFilters} onApply={() => {}} />
      </CalendarAreaProvider>,
    );

    expect(await screen.findByText("Frontend")).toBeInTheDocument();
    expect(screen.getByText("Backend")).toBeInTheDocument();
    expect(screen.getByText("Design")).toBeInTheDocument();
    expect(api.urls("GET /admin/tracks")).toHaveLength(0);
  });
});
