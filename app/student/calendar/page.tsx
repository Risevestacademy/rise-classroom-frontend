import type { Metadata } from "next";

import { CalendarScreen } from "@/components/calendar/CalendarScreen";
import { LeafyTour } from "@/components/tour/LeafyTour";

export const metadata: Metadata = { title: "Calendar" };

export default function StudentCalendarPage() {
  return (
    <>
      <CalendarScreen readOnly />
      <LeafyTour tour="calendar" />
    </>
  );
}
