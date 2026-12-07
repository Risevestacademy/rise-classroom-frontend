import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { NotificationSettings } from "@/components/settings/NotificationSettings";
import { SettingsProvider } from "@/components/settings/SettingsContext";
import { RolePermissions } from "@/components/settings/RolePermissions";
import { SystemPreferencePage } from "@/components/settings/SystemPreferencePages";
import { findAcademyRole } from "@/lib/role-permissions";
import { findSystemPreferencePage } from "@/lib/system-preferences";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

function renderRole(slug: string) {
  render(<RolePermissions role={findAcademyRole(slug)!} />);
  return userEvent.setup();
}

function renderPreferences(slug: string) {
  render(<SystemPreferencePage page={findSystemPreferencePage(slug)!} />);
  return userEvent.setup();
}

describe("RolePermissions", () => {
  it("shows a role's permissions as the design sets them", () => {
    renderRole("mentor");

    expect(
      screen.getByRole("heading", { name: "Roles & Permissions / Mentor" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Mentorship" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Reports" })).not.toBeChecked();
  });

  it("switches a permission on and off", async () => {
    const user = renderRole("student");
    const reports = screen.getByRole("switch", { name: "Reports" });

    await user.click(reports);
    expect(reports).toBeChecked();
    await user.click(reports);
    expect(reports).not.toBeChecked();
  });

  it("keeps every super admin permission on", () => {
    renderRole("super-admin");

    const switches = screen.getAllByRole("switch");
    expect(switches).toHaveLength(8);
    for (const item of switches) {
      expect(item).toBeChecked();
      expect(item).toHaveAttribute("aria-disabled", "true");
    }
  });
});

const notificationRecord = {
  channels: { inApp: true, email: false },
  channelAvailability: { inApp: true, email: false },
  events: {
    newAssignments: { enabled: true, recipients: ["STUDENT"] },
    upcomingClass: { enabled: true, recipients: ["STUDENT", "INSTRUCTOR"] },
    assignmentSubmission: { enabled: true, recipients: ["INSTRUCTOR"] },
    gradePublished: { enabled: true, recipients: ["STUDENT"] },
    announcement: { enabled: true, recipients: ["STUDENT", "MENTOR"] },
    mentorshipCheckin: { enabled: false, recipients: ["MENTOR"] },
  },
  recipientDefaults: { students: true, instructors: true, admins: true, mentors: false },
};

function renderNotifications() {
  const api = mockApi({
    "GET /admin/notification-settings": envelope(notificationRecord),
    "PATCH /admin/notification-settings": (patch: unknown) =>
      envelope({
        ...notificationRecord,
        events: {
          ...notificationRecord.events,
          ...(patch as { events?: object }).events,
        },
        channels: {
          ...notificationRecord.channels,
          ...(patch as { channels?: object }).channels,
        },
      }),
  });
  return {
    api,
    ...renderWithClient(
      <SettingsProvider>
        <NotificationSettings />
      </SettingsProvider>,
    ),
  };
}

describe("NotificationSettings", () => {
  it("shows the academy's saved settings", async () => {
    renderNotifications();

    const recipients = await screen.findByRole("combobox", {
      name: 'Who receives "Upcoming class"',
    });
    expect(recipients).toHaveTextContent("Students");
    expect(recipients).toHaveTextContent("Instructors");
    expect(screen.getByRole("switch", { name: "Mentorship check-in" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Mentors" })).not.toBeChecked();
  });

  it("saves email being switched on", async () => {
    const { api, user } = renderNotifications();
    const email = await screen.findByRole("switch", { name: "Email notifications" });
    expect(email).not.toHaveAttribute("data-disabled");
    expect(screen.queryByText("Coming soon")).not.toBeInTheDocument();

    await user.click(email);

    expect(email).toBeChecked();
    await waitFor(() =>
      expect(api.bodies("PATCH /admin/notification-settings")).toEqual([
        { channels: { email: true } },
      ]),
    );
  });

  it("saves an event being turned off and locks its recipients", async () => {
    const { api, user } = renderNotifications();
    const recipients = await screen.findByRole("combobox", {
      name: 'Who receives "New assignments"',
    });
    expect(recipients).not.toHaveAttribute("data-disabled");

    await user.click(screen.getByRole("switch", { name: "New assignments" }));

    expect(recipients).toHaveAttribute("data-disabled");
    await waitFor(() =>
      expect(api.bodies("PATCH /admin/notification-settings")).toEqual([
        { events: { newAssignments: { enabled: false } } },
      ]),
    );
  });
});

describe("SystemPreferencePage", () => {
  it("only offers a default duration with a default deadline", async () => {
    const user = renderPreferences("assignment-submissions");
    const duration = screen.getByRole("combobox", { name: "Default duration" });
    expect(duration).toHaveAttribute("data-disabled");

    await user.click(
      screen.getByRole("radio", {
        name: /Use a default deadline for all assignments/,
      }),
    );
    expect(duration).not.toHaveAttribute("data-disabled");
  });

  it("hides the late submission rules when they're turned off", async () => {
    const user = renderPreferences("assignment-submissions");
    expect(screen.getByRole("combobox", { name: "Penalty" })).toBeInTheDocument();

    await user.click(screen.getByRole("switch", { name: "Late submissions" }));
    expect(
      screen.queryByRole("combobox", { name: "Late submission policy" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Maximum resubmissions" }),
    ).toBeInTheDocument();
  });

  it("ticks the assessment types the design does", async () => {
    const user = renderPreferences("grading-assessment");
    const quizzes = screen.getByRole("checkbox", { name: /Quizzes/ });

    expect(screen.getByRole("checkbox", { name: /Projects/ })).toBeChecked();
    expect(quizzes).not.toBeChecked();
    await user.click(quizzes);
    expect(quizzes).toBeChecked();
  });

  it("says so when a page isn't designed yet", () => {
    renderPreferences("storage-usage");
    expect(
      screen.getByText("These settings aren't available yet."),
    ).toBeInTheDocument();
  });
});
