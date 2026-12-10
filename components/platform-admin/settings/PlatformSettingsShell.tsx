"use client";

import { Laptop, Palette } from "lucide-react";

import { Notification02, Settings01 } from "@/assets/icons";
import { PlatformTopNav } from "@/components/platform-admin/PlatformTopNav";
import {
  SettingsShell,
  type ShellNavItem,
} from "@/components/settings/SettingsShell";
import {
  platformSettingsBasePath,
  platformSettingsNavItems,
  platformSettingsSearchEntries,
} from "@/lib/platform-settings";

const navIcons: Record<
  (typeof platformSettingsNavItems)[number]["key"],
  ShellNavItem["icon"]
> = {
  general: Settings01,
  appearance: Palette,
  notifications: Notification02,
  preferences: Laptop,
};

const navItems: ShellNavItem[] = platformSettingsNavItems.map((item) => ({
  ...item,
  icon: navIcons[item.key],
}));

/* The academy settings layout, with the platform admin's menu and top nav. */
export function PlatformSettingsShell({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <SettingsShell
      href={platformSettingsBasePath}
      navItems={navItems}
      searchEntries={platformSettingsSearchEntries}
      topNav={
        <PlatformTopNav page="Settings" href={platformSettingsBasePath} />
      }
    >
      {children}
    </SettingsShell>
  );
}
