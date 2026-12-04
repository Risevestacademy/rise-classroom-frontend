import { generalSettingGroups, type GeneralSettingKey } from "@/lib/general-settings";
import type { SettingsSearchEntry } from "@/lib/settings";

/* PENDING-BACKEND: the API has no platform settings endpoints yet, so these
   are the design's sample data and changes last until the page is reloaded. */

export const platformSettingsBasePath = "/platform-admin/settings";

export const platformSettingsRoutes = {
  general: `${platformSettingsBasePath}/general`,
  appearance: `${platformSettingsBasePath}/appearance`,
  notifications: `${platformSettingsBasePath}/notifications`,
  preferences: `${platformSettingsBasePath}/platform-preferences`,
} as const;

/* `comingSoon` sections have no backend yet: they show read-only until it lands. */
export const platformSettingsNavItems = [
  {
    key: "general",
    title: "General",
    href: platformSettingsRoutes.general,
    comingSoon: true,
  },
  {
    key: "appearance",
    title: "Appearance",
    href: platformSettingsRoutes.appearance,
    comingSoon: true,
  },
  {
    key: "notifications",
    title: "Notifications",
    href: platformSettingsRoutes.notifications,
    comingSoon: true,
  },
  {
    key: "preferences",
    title: "Platform Preferences",
    href: platformSettingsRoutes.preferences,
    comingSoon: true,
  },
] as const;

/* The platform admin runs the platform, not classes, so its descriptions say what each setting touches here. */
const platformSettingDescriptions: Partial<Record<GeneralSettingKey, string>> = {
  timeZone: "Used for dates and times on applications, academies and feedback",
};

/* The academy's general settings, less start of week, which the design leaves out here. */
export const platformGeneralSettingGroups = generalSettingGroups.map(
  (group) => ({
    ...group,
    settings: group.settings
      .filter((setting) => setting.key !== "startOfWeek")
      .map((setting) => ({
        ...setting,
        description: platformSettingDescriptions[setting.key] ?? setting.description,
      })),
  }),
);

/* Notifications */

export type PlatformNotificationChannel = "inApp" | "email";

export const platformNotificationChannelLabels: Record<
  PlatformNotificationChannel,
  string
> = {
  inApp: "In-app",
  email: "Email",
};

export const platformNotificationChannels: {
  key: PlatformNotificationChannel;
  label: string;
  description: string;
}[] = [
  {
    key: "email",
    label: "Email notifications",
    description: "Receive important updates in your email inbox",
  },
  {
    key: "inApp",
    label: "In-app notifications",
    description: "Show updates inside Rise Classroom",
  },
];

export const platformNotificationGroups: {
  title: string;
  description: string;
  events: { key: string; label: string }[];
}[] = [
  {
    title: "Onboarding",
    description: "Notifications about new applications and onboarding progress",
    events: [
      { key: "applicationReceived", label: "New application received" },
      { key: "applicantReplied", label: "Applicant replies" },
      { key: "applicationApproved", label: "Application approved" },
      { key: "applicationDeclined", label: "Application declined" },
      { key: "academySetUp", label: "Academy set up completed" },
    ],
  },
  {
    title: "Academies",
    description: "Updates about academy accounts and access",
    events: [
      { key: "academySuspended", label: "Academy suspended" },
      { key: "academyReactivated", label: "Academy reactivated" },
    ],
  },
  {
    title: "Feedback",
    description: "Updates about feedback submitted on the platform",
    events: [
      { key: "feedbackSubmitted", label: "New feedback submitted" },
      { key: "feedbackStatusUpdated", label: "Feedback status updated" },
    ],
  },
];

export type PlatformNotificationEvent = {
  enabled: boolean;
  channels: PlatformNotificationChannel[];
};

export type PlatformNotificationSettings = {
  channels: Record<PlatformNotificationChannel, boolean>;
  events: Record<string, PlatformNotificationEvent>;
};

export const defaultPlatformNotificationSettings: PlatformNotificationSettings =
  {
    channels: { email: true, inApp: true },
    events: Object.fromEntries(
      platformNotificationGroups.flatMap((group) =>
        group.events.map((event) => [
          event.key,
          { enabled: true, channels: ["inApp", "email"] },
        ]),
      ),
    ),
  };

/* Platform preferences */

export type PlatformInformation = {
  name: string;
  supportEmail: string;
  supportWebsite: string;
};

export const platformInformationFields: {
  key: keyof PlatformInformation;
  label: string;
  type: "text" | "email" | "url";
}[] = [
  { key: "name", label: "Platform name", type: "text" },
  { key: "supportEmail", label: "Support email", type: "email" },
  { key: "supportWebsite", label: "Support website", type: "url" },
];

export const defaultPlatformInformation: PlatformInformation = {
  name: "Rise Classroom",
  supportEmail: "support@riseclassroom.com",
  supportWebsite: "https://riseclassroom.com/help",
};

/* Search */

export const platformSettingsSearchEntries: SettingsSearchEntry[] = [
  ...platformGeneralSettingGroups.flatMap((group) =>
    group.settings.map((setting) => ({
      label: setting.label,
      section: "General",
      href: platformSettingsRoutes.general,
    })),
  ),
  ...["Interface theme", "Workspace theme", "Reduce motion"].map((label) => ({
    label,
    section: "Appearance",
    href: platformSettingsRoutes.appearance,
  })),
  ...[
    ...platformNotificationChannels.map((channel) => channel.label),
    ...platformNotificationGroups.flatMap((group) =>
      group.events.map((event) => event.label),
    ),
  ].map((label) => ({
    label,
    section: "Notifications",
    href: platformSettingsRoutes.notifications,
  })),
  ...[
    "Allow new applications",
    "Platform availability",
    ...platformInformationFields.map((field) => field.label),
  ].map((label) => ({
    label,
    section: "Platform Preferences",
    href: platformSettingsRoutes.preferences,
  })),
];

/* Where /platform-admin/settings opens: the first section that works. */
export const platformSettingsHomeHref =
  platformSettingsNavItems.find((item) => !item.comingSoon)?.href ??
  platformSettingsRoutes.general;
