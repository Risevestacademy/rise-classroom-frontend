import type { Metadata } from "next";

import { LiveJoinPage } from "@/components/live-room/LivePages";
import { LeafyTour } from "@/components/tour/LeafyTour";

export const metadata: Metadata = { title: "Live sessions" };

export default function StudentLivePage() {
  return (
    <>
      <LiveJoinPage basePath="/student" />
      <LeafyTour tour="live" />
    </>
  );
}
