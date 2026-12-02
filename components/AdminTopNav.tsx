"use client";

import { AdminCohortSelect } from "@/components/AdminCohortSelect";
import { AppTopNav, type Crumb } from "@/components/AppTopNav";
import { TopNavSearch } from "@/components/search/SearchBox";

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
      search={<TopNavSearch scope="admin" />}
    />
  );
}
