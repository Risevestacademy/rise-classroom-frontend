import { Metadata } from "next";

import { PlatformSettingsShell } from "@/components/platform-admin/settings/PlatformSettingsShell";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage how Rise Classroom works across the platform.",
};

export default function PlatformSettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PlatformSettingsShell>{children}</PlatformSettingsShell>;
}
