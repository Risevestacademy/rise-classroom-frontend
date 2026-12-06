"use client";

import { useQuery } from "@tanstack/react-query";

import { Skeleton } from "@/components/ui/skeleton";
import { StudentEngagementAlert } from "@/components/engagement/StudentEngagementAlert";
import { ContinueLearningCard } from "@/components/student-dashboard/ContinueLearningCard";
import { RecentActivityCard } from "@/components/student-dashboard/RecentActivityCard";
import { UpcomingDeadlinesCard } from "@/components/student-dashboard/UpcomingDeadlinesCard";
import { LeafyTour } from "@/components/tour/LeafyTour";
import { UpcomingEvents } from "@/components/student-dashboard/UpcomingEvents";
import { sessionQuery } from "@/lib/session-query";
import { continueLearning } from "@/lib/student-dashboard";
import { useStudentCurriculum } from "@/lib/student-lessons";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

export default function StudentDashboardPage() {
  const session = useQuery(sessionQuery());
  // Shared with the cards and the learning pages, so this is one request.
  const curriculum = useStudentCurriculum();

  const user = session.data?.user;
  const firstName = (user?.displayName ?? user?.name ?? "").split(" ")[0];
  const hasStarted = Boolean(
    curriculum.enrollment &&
    continueLearning(curriculum.enrollment, curriculum.topics),
  );

  return (
    <div className="flex flex-col gap-8">
      <div data-tour="greeting" className="w-fit">
        {session.isPending ? (
          <Skeleton className="h-8 w-64" />
        ) : (
          <h1 className="text-2xl font-medium text-neutral-800">
            {getGreeting()}
            {firstName ? `, ${firstName}` : ""}
          </h1>
        )}
        <p className="mt-1 text-sm text-neutral-500">
          {curriculum.isPending || hasStarted
            ? "Here’s what’s happening in your learning journey"
            : "Your learning journey starts here"}
        </p>
      </div>

      <StudentEngagementAlert />

      {/* Two rows, so Recent Activity and Upcoming deadlines line up and share a height.
          Each card sits in a one-cell grid, which stretches it to fill its row and gives
          Leafy's tour something to point at. That cell can shrink (min-w-0, and grid-cols-1
          is minmax(0, 1fr)), so a long one-line title, such as an announcement's, is cut
          short with an ellipsis instead of widening the card past the screen. */}
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div data-tour="continue-learning" className="grid min-w-0 grid-cols-1">
          <ContinueLearningCard />
        </div>
        <div
          data-tour="upcoming-events"
          className="min-w-0 xl:border-b xl:border-neutral-200 xl:pb-4"
        >
          <UpcomingEvents />
        </div>
        <div data-tour="recent-activity" className="grid min-w-0 grid-cols-1">
          <RecentActivityCard className="min-h-72 xl:min-h-120" />
        </div>
        <div data-tour="deadlines" className="grid min-w-0 grid-cols-1">
          <UpcomingDeadlinesCard className="min-h-72 xl:min-h-120" />
        </div>
      </div>

      <LeafyTour tour="dashboard" />
    </div>
  );
}
