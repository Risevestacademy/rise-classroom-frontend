import { Suspense } from "react";
import type { Metadata } from "next";

import { AppTopNav } from "@/components/AppTopNav";
import { AnnouncementsScreen } from "@/components/announcements/AnnouncementsScreen";

export const metadata: Metadata = { title: "Announcements" };

export default function MentorAnnouncementsPage() {
  return (
    <>
      <AppTopNav
        basePath="/mentor"
        breadcrumb={["Overview", { label: "Announcements", href: "/mentor/announcements" }]}
      />
      <Suspense>
        <AnnouncementsScreen
          description="Share updates with your students and review what has been sent."
          emptyDescription="Announcements you publish to your students will show here."
          fixedAudience={{ type: "MENTEES" }}
        />
      </Suspense>
    </>
  );
}
