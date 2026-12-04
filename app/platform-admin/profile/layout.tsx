import { Metadata } from "next";

import { PlatformProfileShell } from "@/components/platform-admin/profile/PlatformProfileShell";

export const metadata: Metadata = {
  title: "Profiles",
  description: "Your personal profile and account security.",
};

export default function PlatformProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PlatformProfileShell>{children}</PlatformProfileShell>;
}
