import { Suspense } from "react";
import type { Metadata } from "next";

import { AdminTopNav } from "@/components/AdminTopNav";
import { NotificationsScreen } from "@/components/notifications/NotificationsScreen";

export const metadata: Metadata = { title: "Notifications" };

export default function AdminNotificationsPage() {
  return (
    <>
      <AdminTopNav
        breadcrumb={["Overview", { label: "Notifications", href: "/admin/notifications" }]}
      />
      <Suspense>
        <NotificationsScreen
          basePath="/admin"
          description="Activity and updates across your academy"
          emptyDescription="Updates across your academy will show up here."
          settingsHref="/admin/settings/notifications"
        />
      </Suspense>
    </>
  );
}
