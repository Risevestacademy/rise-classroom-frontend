import type { Metadata } from "next";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { ScheduleLiveSessionButton } from "@/components/calendar/LiveSessionForm";
import { LiveSessionsScreen } from "@/components/LiveSessionsScreen";

export const metadata: Metadata = { title: "Live sessions" };

export default function InstructorLiveSessionsPage() {
  return (
    <LiveSessionsScreen
      joinPath="/instructor/live"
      action={<ScheduleLiveSessionButton audience="instructor" />}
      topNav={
        <InstructorNavbar
          breadcrumb={[
            "Teaching",
            { label: "Live sessions", href: "/instructor/live-sessions" },
          ]}
        />
      }
    />
  );
}
