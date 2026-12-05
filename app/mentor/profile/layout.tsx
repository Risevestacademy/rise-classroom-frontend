"use client";

import { IdCard } from "lucide-react";

import { AppTopNav } from "@/components/AppTopNav";
import {
  SettingsShell,
  type ShellNavItem,
} from "@/components/settings/SettingsShell";
import type { SettingsSearchEntry } from "@/lib/settings";

/* Mentors don't run the academy, so only their personal profile shows here. */
const navItems: ShellNavItem[] = [
  {
    key: "personal",
    title: "Personal profile",
    href: "/mentor/profile",
    icon: IdCard,
  },
];

/* What the settings search finds: the personal profile's fields and its password page. */
const searchEntries: SettingsSearchEntry[] = [
  ...[
    "Personal profile",
    "Full name",
    "Nickname",
    "Email address",
    "Phone number",
    "Profile picture",
  ].map((label) => ({ label, section: "Personal profile", href: "/mentor/profile" })),
  ...["Password", "Change password"].map((label) => ({
    label,
    section: "Security",
    href: "/mentor/profile/password",
  })),
];

export default function MentorProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SettingsShell
      title="Profiles"
      href="/mentor/profile"
      navItems={navItems}
      searchEntries={searchEntries}
      topNav={
        <AppTopNav
          basePath="/mentor"
          breadcrumb={["Overview", { label: "Profiles", href: "/mentor/profile" }]}
        />
      }
    >
      {children}
    </SettingsShell>
  );
}
