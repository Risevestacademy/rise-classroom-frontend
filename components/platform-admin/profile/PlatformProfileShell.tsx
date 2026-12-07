"use client";

import { IdCard, ShieldCheck } from "lucide-react";

import { PlatformTopNav } from "@/components/platform-admin/PlatformTopNav";
import {
  SettingsShell,
  type ShellNavItem,
} from "@/components/settings/SettingsShell";
import {
  platformProfileBasePath,
  platformProfileNavItems,
  platformProfileSearchEntries,
} from "@/lib/platform-profile";

const navIcons: Record<
  (typeof platformProfileNavItems)[number]["key"],
  ShellNavItem["icon"]
> = {
  personal: IdCard,
  security: ShieldCheck,
};

const navItems: ShellNavItem[] = platformProfileNavItems.map((item) => ({
  ...item,
  icon: navIcons[item.key],
}));

/* The settings layout, with the platform admin's profile menu and top nav. */
export function PlatformProfileShell({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <SettingsShell
      title="Profiles"
      href={platformProfileBasePath}
      navItems={navItems}
      searchEntries={platformProfileSearchEntries}
      topNav={
        <PlatformTopNav page="Profiles" href={platformProfileBasePath} />
      }
    >
      {children}
    </SettingsShell>
  );
}
