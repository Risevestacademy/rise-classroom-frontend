"use client";

import { Suspense } from "react";

import { AdminCohortSelect } from "@/components/AdminCohortSelect";
import { AppTopNav, type Crumb } from "@/components/AppTopNav";
import {
  AdminSearchBox,
  AdminSearchButton,
} from "@/components/search/AdminSearchBox";
import { SearchField } from "@/components/ui/search-field";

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
      search={
        <>
          {/* Reads the URL, so it waits for the page to render on the client. */}
          <Suspense
            fallback={
              <div className="hidden md:block">
                <SearchField
                  value=""
                  onValueChange={() => {}}
                  placeholder="Search"
                  className="h-10 w-50 lg:w-60"
                  inputClassName="text-sm"
                />
              </div>
            }
          >
            <AdminSearchBox />
          </Suspense>
          <AdminSearchButton />
        </>
      }
    />
  );
}
