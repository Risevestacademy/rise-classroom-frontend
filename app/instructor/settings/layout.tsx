import type { Metadata } from "next";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { ProfileSettingsProvider } from "@/components/student-settings/ProfileParts";

export const metadata: Metadata = { title: "Settings" };

/* The instructor's profile and settings: the same pages students have under
   /student/profile, with the instructor's tracks in place of a mentor. */
export default function InstructorSettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProfileSettingsProvider role="instructor" basePath="/instructor/settings">
      <InstructorNavbar
        breadcrumb={["Account", { label: "Settings", href: "/instructor/settings" }]}
      />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </ProfileSettingsProvider>
  );
}
