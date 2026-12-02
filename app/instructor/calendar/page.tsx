"use client";

import { useQuery } from "@tanstack/react-query";

import { CalendarAreaProvider } from "@/components/calendar/CalendarArea";
import { CalendarScreen } from "@/components/calendar/CalendarScreen";
import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { instructorQueries } from "@/lib/instructor";

/* The instructor's calendar: the screen admins, mentors and students use,
   limited to the tracks they teach. The API needs a cohort for every event
   and task, so new ones go in the cohort of their first track. */
export default function InstructorCalendarPage() {
  const assignments = useQuery(instructorQueries.myTracks());

  return (
    <CalendarAreaProvider area="instructor">
      <CalendarScreen
        topNav={
          <InstructorNavbar
            breadcrumb={["Teaching", { label: "Calendar", href: "/instructor/calendar" }]}
          />
        }
        taskCohortId={assignments.data?.[0]?.cohortId}
        noTaskCohort="Events and tasks are kept in a cohort you teach, and you aren't assigned to one yet."
      />
    </CalendarAreaProvider>
  );
}
