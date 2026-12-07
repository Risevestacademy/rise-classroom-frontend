import { Suspense } from "react";
import type { Metadata } from "next";

import { AppTopNav } from "@/components/AppTopNav";
import { SearchScreen } from "@/components/search/SearchScreen";

export const metadata: Metadata = { title: "Search" };

export default function MentorSearchPage() {
  return (
    <>
      <AppTopNav
        basePath="/mentor"
        breadcrumb={["Overview", { label: "Search", href: "/mentor/search" }]}
      />
      {/* Reads the query from the URL, so it renders on the client. */}
      <Suspense>
        <SearchScreen scope="mentor" />
      </Suspense>
    </>
  );
}
