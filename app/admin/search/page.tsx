import { Suspense } from "react";
import type { Metadata } from "next";

import { AdminTopNav } from "@/components/AdminTopNav";
import { SearchScreen } from "@/components/search/SearchScreen";

export const metadata: Metadata = { title: "Search" };

export default function AdminSearchPage() {
  return (
    <>
      <AdminTopNav breadcrumb={["Overview", { label: "Search", href: "/admin/search" }]} />
      {/* Reads the query from the URL, so it renders on the client. */}
      <Suspense>
        <SearchScreen />
      </Suspense>
    </>
  );
}
