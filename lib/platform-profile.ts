import type { SettingsSearchEntry } from "@/lib/settings";

export const platformProfileBasePath = "/platform-admin/profile";

export const platformProfileRoutes = {
  personal: `${platformProfileBasePath}/personal`,
  security: `${platformProfileBasePath}/security`,
  password: `${platformProfileBasePath}/security/password`,
} as const;

export const platformProfileNavItems = [
  {
    key: "personal",
    title: "Personal profile",
    href: platformProfileRoutes.personal,
  },
  { key: "security", title: "Security", href: platformProfileRoutes.security },
] as const;

export const platformProfileSearchEntries: SettingsSearchEntry[] = [
  ...["Full name", "Nickname", "Email address", "Phone number", "Avatar"].map(
    (label) => ({
      label,
      section: "Personal profile",
      href: platformProfileRoutes.personal,
    }),
  ),
  {
    label: "Change password",
    section: "Security",
    href: platformProfileRoutes.password,
  },
];
