import { Suspense } from "react";
import type { Metadata } from "next";

import { SearchScreen } from "@/components/search/SearchScreen";

export const metadata: Metadata = { title: "Search" };

export default function StudentSearchPage() {
  return (
    /* Reads the query from the URL, so it renders on the client. */
    <Suspense>
      <SearchScreen scope="student" embedded />
    </Suspense>
  );
}
