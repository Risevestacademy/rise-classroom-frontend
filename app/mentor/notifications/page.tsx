import { Suspense } from "react";
import type { Metadata } from "next";

import { AppTopNav } from "@/components/AppTopNav";
import { NotificationsScreen } from "@/components/notifications/NotificationsScreen";

export const metadata: Metadata = { title: "Notifications" };

export default function MentorNotificationsPage() {
  return (
    <>
      <AppTopNav
        basePath="/mentor"
        breadcrumb={["Overview", { label: "Notifications", href: "/mentor/notifications" }]}
      />
      <Suspense>
        <NotificationsScreen
          basePath="/mentor"
          description="Activity and updates about your students"
          emptyDescription="Updates about your students will show up here."
        />
      </Suspense>
    </>
  );
}
