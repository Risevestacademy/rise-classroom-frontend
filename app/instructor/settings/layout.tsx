import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { SettingsShell } from "@/components/settings/SettingsShell";
import {
  instructorSettingsBasePath,
  instructorSettingsNavItems,
  instructorSettingsSearchEntries,
} from "@/lib/settings";

export default function InstructorSettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SettingsShell
      href={instructorSettingsBasePath}
      navItems={[...instructorSettingsNavItems]}
      searchEntries={instructorSettingsSearchEntries}
      topNav={
        <InstructorNavbar
          breadcrumb={[
            "Overview",
            { label: "Settings", href: instructorSettingsBasePath },
          ]}
        />
      }
    >
      {children}
    </SettingsShell>
  );
}