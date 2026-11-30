"use client";

import { AdminCohortSelect } from "@/components/AdminCohortSelect";
import { AppTopNav, type Crumb } from "@/components/AppTopNav";

export function AdminTopNav({
  breadcrumb = ["Overview", { label: "Dashboard", href: "/admin/dashboard" }],
}: {
  breadcrumb?: Crumb[];
}) {
  return (
    <AppTopNav
      basePath="/admin"
      breadcrumb={breadcrumb}
      filters={
        <div data-tour="cohort-select">
          <AdminCohortSelect />
        </div>
      }
    />
  );
}
