"use client";

import * as React from "react";

import { AdminCohortSelect } from "@/components/AdminCohortSelect";
import { AdminNotificationsPanel } from "@/components/AdminNotificationsPanel";
import { AppTopNav, type Crumb } from "@/components/AppTopNav";
import {
  AdminSearchBox,
  AdminSearchButton,
} from "@/components/search/AdminSearchBox";
import { SearchField } from "@/components/ui/search-field";
import { useAdminNotifications } from "@/lib/admin-notifications";

export function AdminTopNav({
  breadcrumb = ["Overview", { label: "Dashboard", href: "/admin/dashboard" }],
}: {
  breadcrumb?: Crumb[];
}) {
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const { unreadCount } = useAdminNotifications();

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
          <React.Suspense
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
          </React.Suspense>
          <AdminSearchButton />
        </>
      }
      unreadCount={unreadCount}
      notificationsOpen={notificationsOpen}
      onNotificationsClick={() => setNotificationsOpen(true)}
    >
      <AdminNotificationsPanel
        open={notificationsOpen}
        onOpenChange={setNotificationsOpen}
      />
    </AppTopNav>
  );
}
