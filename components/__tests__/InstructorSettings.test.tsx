import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";

import {
  EditProfileScreen,
  HelpScreen,
  NotificationSettingsScreen,
  ProfileOverviewScreen,
} from "@/components/student-settings/ProfileScreens";
import { ProfileSettingsProvider } from "@/components/student-settings/ProfileParts";
import type { PushNotifications } from "@/lib/use-push-notifications";
import { envelope, mockApi, renderWithClient, reply } from "@/test/utils";

const navigate = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigate, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

/* The browser's push state, set per test. */
const push = vi.hoisted(() => ({ current: undefined as unknown as PushNotifications }));

vi.mock("@/lib/use-push-notifications", () => ({
  usePushNotifications: () => push.current,
}));

const me = {
  id: "u2",
  firstName: "Tunde",
  lastName: "Bello",
  displayName: "Mr Tunde",
  phoneNumber: null,
  location: null,
  description: null,
  email: "tunde@example.com",
  image: null,
  role: "INSTRUCTOR",
  status: "ACTIVE",
  onboardedAt: null,
  createdAt: "2026-09-01T00:00:00.000Z",
  organization: { id: "o1", name: "Rise" },
  memberships: [],
};

function assignment(track: string, cohort: string) {
  return {
    id: `${track}-${cohort}`,
    instructorId: "u2",
    trackId: track,
    cohortId: cohort,
    track: { id: track, name: track },
    cohort: { id: cohort, name: cohort },
  };
}

function asInstructor(ui: React.ReactElement) {
  return renderWithClient(
    <ProfileSettingsProvider role="instructor" basePath="/instructor/settings">
      {ui}
    </ProfileSettingsProvider>,
  );
}

describe("instructor settings page", () => {
  it("shows the instructor's details and the track they teach, from /me and their tracks", async () => {
    mockApi({
      "GET /me": envelope(me),
      "GET /instructor/tracks": envelope([assignment("Frontend", "Cohort 2026")]),
    });
    asInstructor(<ProfileOverviewScreen />);

    expect(await screen.findByText("Mr Tunde")).toBeInTheDocument();
    expect(screen.getByText("Tunde Bello")).toBeInTheDocument();
    expect(screen.getByText("tunde@example.com")).toBeInTheDocument();
    expect(screen.getByText("Not added")).toBeInTheDocument();
    expect(await screen.findByText("Frontend · Cohort 2026")).toBeInTheDocument();
    expect(screen.getByText("Your account and the tracks you teach")).toBeInTheDocument();

    /* A student's mentor and attendance don't apply. */
    expect(screen.queryByText("Mentor")).not.toBeInTheDocument();
    expect(screen.queryByText("Attendance")).not.toBeInTheDocument();
  });

  it("links to the instructor's own sub-pages", async () => {
    mockApi({ "GET /me": envelope(me), "GET /instructor/tracks": envelope([]) });
    asInstructor(<ProfileOverviewScreen />);

    expect(await screen.findByRole("link", { name: /Edit profile/ })).toHaveAttribute(
      "href",
      "/instructor/settings/edit",
    );
    expect(screen.getByRole("link", { name: /Notification settings/ })).toHaveAttribute(
      "href",
      "/instructor/settings/notifications",
    );
    expect(await screen.findByText("Not assigned yet")).toBeInTheDocument();
  });

  it("sums up several tracks", async () => {
    mockApi({
      "GET /me": envelope(me),
      "GET /instructor/tracks": envelope([
        assignment("Frontend", "Cohort 2026"),
        assignment("Backend", "Cohort 2026"),
      ]),
    });
    asInstructor(<ProfileOverviewScreen />);

    expect(await screen.findByText("2 tracks across 1 cohort")).toBeInTheDocument();
  });
});

describe("instructor edit profile page", () => {
  it("saves with PATCH /me and goes back to settings", async () => {
    const api = mockApi({
      "GET /me": envelope(me),
      "GET /instructor/tracks": envelope([assignment("Frontend", "Cohort 2026")]),
      "PATCH /me": (body: unknown) =>
        reply(200, envelope({ ...me, ...Object.fromEntries(body as FormData) })),
    });
    const { user } = asInstructor(<EditProfileScreen />);

    const phone = await screen.findByLabelText(/Phone number/);
    await user.type(phone, "+2348012345678");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(navigate).toHaveBeenCalledWith("/instructor/settings?updated=1");
    const sent = api.bodies("PATCH /me")[0] as FormData;
    expect(sent.get("phoneNumber")).toBe("+2348012345678");
    expect(sent.has("displayName")).toBe(false);
  });

  it("shows the tracks they teach as read-only", async () => {
    mockApi({
      "GET /me": envelope(me),
      "GET /instructor/tracks": envelope([assignment("Frontend", "Cohort 2026")]),
    });
    asInstructor(<EditProfileScreen />);

    expect(await screen.findByDisplayValue("Frontend")).toHaveAttribute("readonly");
    expect(
      screen.getByText("The tracks you teach are assigned by your admin"),
    ).toBeInTheDocument();
  });
});

describe("notification settings page", () => {
  const event = (enabled: boolean, recipients: string[]) => ({ enabled, recipients });
  const academySettings = {
    channels: { inApp: true, email: true },
    channelAvailability: { inApp: true, email: false },
    events: {
      newAssignments: event(true, ["STUDENT"]),
      upcomingClass: event(true, ["STUDENT", "INSTRUCTOR"]),
      assignmentSubmission: event(true, ["INSTRUCTOR"]),
      gradePublished: event(false, ["INSTRUCTOR"]),
      announcement: event(true, ["STUDENT", "MENTOR"]),
      mentorshipCheckin: event(true, ["MENTOR"]),
    },
    recipientDefaults: { students: true, instructors: true, mentors: true, admins: true },
  };

  function setPush(overrides: Partial<PushNotifications>) {
    mockApi({ "GET /notifications/settings": envelope(academySettings) });
    push.current = {
      state: "off",
      choice: null,
      isChanging: false,
      failed: false,
      turnOn: vi.fn(),
      turnOff: vi.fn(),
      ...overrides,
    };
    return push.current;
  }

  it("turns push notifications off for this device", async () => {
    const current = setPush({ state: "on" });
    const { user } = asInstructor(<NotificationSettingsScreen />);

    const toggle = screen.getByRole("switch", { name: "Push notifications" });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(current.turnOff).toHaveBeenCalled();
  });

  it("turns them on", async () => {
    const current = setPush({ state: "off" });
    const { user } = asInstructor(<NotificationSettingsScreen />);

    await user.click(screen.getByRole("switch", { name: "Push notifications" }));
    expect(current.turnOn).toHaveBeenCalled();
  });

  it("explains a browser that blocked notifications", () => {
    setPush({ state: "blocked" });
    asInstructor(<NotificationSettingsScreen />);

    expect(screen.getByRole("switch", { name: "Push notifications" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByText(/blocked for Rise Classroom in this browser/)).toBeInTheDocument();
  });

  it("explains a browser that can't show notifications", () => {
    setPush({ state: "unsupported" });
    asInstructor(<NotificationSettingsScreen />);

    expect(screen.getByText(/This browser can’t show notifications/)).toBeInTheDocument();
  });

  it("waits for the browser before showing the switch", () => {
    setPush({ state: undefined });
    asInstructor(<NotificationSettingsScreen />);

    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("shows what the academy notifies instructors about, read-only", async () => {
    setPush({ state: "on" });
    asInstructor(<NotificationSettingsScreen />);

    expect(await screen.findByText("Upcoming class")).toBeInTheDocument();
    expect(screen.getByText("Assignment submission")).toBeInTheDocument();
    /* Off, or not sent to instructors */
    expect(screen.queryByText("Grade published")).not.toBeInTheDocument();
    expect(screen.queryByText("New assignments")).not.toBeInTheDocument();
    expect(screen.getByText("Email").nextElementSibling).toHaveTextContent("On");
    expect(screen.getByText("In the app").nextElementSibling).toHaveTextContent("On");
    expect(screen.getAllByRole("switch")).toHaveLength(1);
  });

  it("says when a change fails", () => {
    setPush({ state: "off", failed: true });
    asInstructor(<NotificationSettingsScreen />);

    expect(screen.getByRole("alert")).toHaveTextContent("That didn’t work");
  });
});

describe("instructor help page", () => {
  it("answers instructors' questions", () => {
    asInstructor(<HelpScreen />);

    expect(screen.getByText("Why can't my students see a module?")).toBeInTheDocument();
    expect(screen.queryByText("How do I join a live class?")).not.toBeInTheDocument();
  });
});
