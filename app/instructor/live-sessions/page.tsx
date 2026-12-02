import type { Metadata } from "next";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { ScheduleLiveSessionButton } from "@/components/calendar/LiveSessionForm";
import { LiveSessionsScreen } from "@/components/LiveSessionsScreen";

export const metadata: Metadata = { title: "Live sessions" };

export default async function InstructorLiveSessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  /* A search result opens its session straight away. */
  const { session } = await searchParams;
  return (
    <LiveSessionsScreen
      joinPath="/instructor/live"
      action={<ScheduleLiveSessionButton audience="instructor" />}
      openSessionId={session ?? null}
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
