import { Suspense } from "react";
import type { Metadata } from "next";

import { AdminTopNav } from "@/components/AdminTopNav";
import { ActivityLog } from "./ActivityLog";

export const metadata: Metadata = { title: "Activity log" };

export default function AdminActivityLogPage() {
  return (
    <>
      <AdminTopNav
        breadcrumb={[
          { label: "Overview", href: "/admin/dashboard" },
          { label: "Activity log", href: "/admin/activity-log" },
        ]}
      />
      <Suspense>
        <ActivityLog />
      </Suspense>
    </>
  );
}
