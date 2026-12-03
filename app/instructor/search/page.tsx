import { Suspense } from "react";
import type { Metadata } from "next";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { SearchScreen } from "@/components/search/SearchScreen";

export const metadata: Metadata = { title: "Search" };

export default function InstructorSearchPage() {
  return (
    <>
      <InstructorNavbar
        breadcrumb={["Overview", { label: "Search", href: "/instructor/search" }]}
      />
      {/* Reads the query from the URL, so it renders on the client. */}
      <Suspense>
        <SearchScreen scope="instructor" />
      </Suspense>
    </>
  );
}
