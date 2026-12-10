import { Suspense } from "react";
import type { Metadata } from "next";

import { PlatformTopNav } from "@/components/platform-admin/PlatformTopNav";
import { SearchScreen } from "@/components/search/SearchScreen";

export const metadata: Metadata = { title: "Search" };

export default function PlatformAdminSearchPage() {
  return (
    <>
      <PlatformTopNav page="Search" href="/platform-admin/search" />
      {/* Reads the query from the URL, so it renders on the client. */}
      <Suspense>
        <SearchScreen scope="platform-admin" />
      </Suspense>
    </>
  );
}
