import { queryOptions } from "@tanstack/react-query";

import { api, type Envelope } from "@/lib/api";

export type NotificationToggle = { key: string; label: string; description: string };

export const notificationChannels: NotificationToggle[] = [
  {
    key: "email",
    label: "Email notifications",
    description: "Send important updates to users email",
  },
  {
    key: "inApp",
    label: "In-app notifications",
    description: "Show updates inside Rise Classroom",
  },
];

export type NotificationRecipient =
  | "students"
  | "instructors"
  | "admins"
  | "mentors";

export const notificationRecipientLabels: Record<NotificationRecipient, string> =
  {
    students: "Students",
    mentors: "Mentors",
    instructors: "Instructors",
    admins: "Admins",
  };

export const notificationEvents: NotificationToggle[] = [
  {
    key: "newAssignments",
    label: "New assignments",
    description: "When an assignment is created",
  },
  {
    key: "upcomingClass",
    label: "Upcoming class",
    description: "Reminder for scheduled classes or sessions",
  },
  {
    key: "assignmentSubmission",
    label: "Assignment submission",
    description: "When a student submits an assignment",
  },
  {
    key: "gradePublished",
    label: "Grade published",
    description: "When a grade or feedback is released",
  },
  {
    key: "announcement",
    label: "Announcement",
    description: "Academy or cohort-wide updates",
  },
  {
    key: "mentorshipCheckin",
    label: "Mentorship check-in",
    description: "Reminders for upcoming or missed sessions",
  },
];

export const notificationRecipientDefaults: (NotificationToggle & {
  key: NotificationRecipient;
})[] = [
  {
    key: "students",
    label: "Students",
    description: "Receive academy updates, assignments, grades and reminders",
  },
  {
    key: "instructors",
    label: "Instructors",
    description:
      "Receive submissions alert, performance updates and announcements",
  },
  {
    key: "admins",
    label: "Admins",
    description:
      "Receive operational updates, program changes and critical alerts",
  },
  {
    key: "mentors",
    label: "Mentors",
    description: "Receive mentorship activities, student updates and reminders",
  },
];

/* The academy's settings as `/admin/notification-settings` stores them. */

type ApiRecipient = "STUDENT" | "INSTRUCTOR" | "MENTOR" | "ADMIN";

const apiRecipients: Record<NotificationRecipient, ApiRecipient> = {
  students: "STUDENT",
  instructors: "INSTRUCTOR",
  mentors: "MENTOR",
  admins: "ADMIN",
};

export type NotificationSettingsRecord = {
  channels: Record<"inApp" | "email", boolean>;
  /** Not used: the API keeps email false here even though it now sends email. */
  channelAvailability: Record<"inApp" | "email", boolean>;
  events: Record<string, { enabled: boolean; recipients: ApiRecipient[] }>;
  recipientDefaults: Record<NotificationRecipient, boolean>;
};

export type NotificationSettingsPatch = {
  channels?: Partial<NotificationSettingsRecord["channels"]>;
  events?: Record<string, { enabled?: boolean; recipients?: ApiRecipient[] }>;
  recipientDefaults?: Partial<NotificationSettingsRecord["recipientDefaults"]>;
};

export const toApiRecipients = (recipients: NotificationRecipient[]) =>
  recipients.map((recipient) => apiRecipients[recipient]);

export const fromApiRecipients = (recipients: ApiRecipient[]) =>
  (Object.keys(apiRecipients) as NotificationRecipient[]).filter((recipient) =>
    recipients.includes(apiRecipients[recipient]),
  );

/** The record with `patch` applied, for showing a change before it saves. */
export function applyNotificationPatch(
  record: NotificationSettingsRecord,
  patch: NotificationSettingsPatch,
): NotificationSettingsRecord {
  const events = { ...record.events };
  for (const [key, change] of Object.entries(patch.events ?? {})) {
    events[key] = { ...events[key], ...change };
  }
  return {
    ...record,
    channels: { ...record.channels, ...patch.channels },
    events,
    recipientDefaults: { ...record.recipientDefaults, ...patch.recipientDefaults },
  };
}

async function getNotificationSettings() {
  const { data } = await api.get<Envelope<NotificationSettingsRecord>>(
    "/admin/notification-settings",
  );
  return data;
}

/* The same settings, read-only, for anyone in the academy. */
async function getAcademyNotificationSettings() {
  const { data } = await api.get<Envelope<NotificationSettingsRecord>>(
    "/notifications/settings",
  );
  return data;
}

/* The events the academy has switched on for a role, in the order the
   admin's settings list them. */
export function eventsFor(
  record: NotificationSettingsRecord,
  recipient: NotificationRecipient,
): NotificationToggle[] {
  return notificationEvents.filter((event) => {
    const config = record.events[event.key];
    return config?.enabled && config.recipients.includes(apiRecipients[recipient]);
  });
}

export async function updateNotificationSettings(patch: NotificationSettingsPatch) {
  const { data } = await api.patch<Envelope<NotificationSettingsRecord>>(
    "/admin/notification-settings",
    patch,
  );
  return data;
}

export const notificationSettingsQueries = {
  admin: () =>
    queryOptions({
      queryKey: ["admin", "notification-settings"] as const,
      queryFn: getNotificationSettings,
    }),

  academy: () =>
    queryOptions({
      queryKey: ["notification-settings", "academy"] as const,
      queryFn: getAcademyNotificationSettings,
    }),
};
