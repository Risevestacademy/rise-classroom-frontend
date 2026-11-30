import type { Metadata } from "next";

import { AppTopNav } from "@/components/AppTopNav";
import { ProfileSettingsProvider } from "@/components/student-settings/ProfileParts";

export const metadata: Metadata = { title: "Settings" };

/* The mentor's profile and settings: the same pages students have under
   /student/profile, with their students and a bio in place of a track. */
export default function MentorSettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProfileSettingsProvider role="mentor" basePath="/mentor/settings">
      <AppTopNav
        basePath="/mentor"
        breadcrumb={["Account", { label: "Settings", href: "/mentor/settings" }]}
      />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </ProfileSettingsProvider>
  );
}
