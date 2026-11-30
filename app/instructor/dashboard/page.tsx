"use client";

import * as React from "react";
import Link from "next/link";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Calendar,
  FileClock,
  HelpCircle,
  Layers,
  Users,
  Video,
} from "lucide-react";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { InstructorSetupChecklist } from "@/components/instructor-setup/InstructorSetup";
import { Skeleton } from "@/components/ui/skeleton";
import { SelectInput } from "@/components/ui/select";
import { curriculumApis } from "@/features/curriculum/api";
import { instructorQueries } from "@/lib/instructor";
import {
  awaitsReview,
  closedModules,
  deliveryProgress,
  instructorDashboardQueries,
  openLessons,
  publishedAssignments,
  recentActivity,
  upcomingItems,
  type ActivityItem,
  type CurriculumTree,
  type UpcomingItem,
} from "@/lib/instructor-dashboard";
import { liveSessionQueries, upcomingRange } from "@/lib/live-sessions";
import { sessionQuery } from "@/lib/session-query";
import { cn } from "@/lib/utils";

function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

/* How far ahead the Upcoming list looks. */
const windows = { "7": "This week", "14": "Next 2 weeks", "31": "This month" } as const;
type Ahead = keyof typeof windows;

const badgeTones: Record<UpcomingItem["tone"] | ActivityItem["tone"], string> = {
  error: "bg-surface-error-badge text-text-error border-border-error",
  warning: "bg-surface-warning-badge text-text-warning border-border-warning",
  info: "bg-surface-info-badge text-text-info border-border-info",
  success: "bg-surface-success-badge text-text-success border-border-success",
};

const isSameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

export default function DashboardOverview() {
  const [now] = React.useState(() => Date.now());
  const [ahead, setAhead] = React.useState<Ahead>("7");

  const session = useQuery(sessionQuery());
  const myTracks = useQuery(instructorQueries.myTracks());
  const assignments = myTracks.data ?? [];
  const trackNames = new Map(assignments.map((a) => [a.trackId, a.track?.name ?? "Track"]));

  /* Each curriculum's modules, lessons and assignments. */
  const curricula = useQuery(instructorDashboardQueries.curricula());
  const treeQueries = useQueries({
    queries: (curricula.data ?? []).map((c) => instructorDashboardQueries.tree(c.id)),
  });
  const trees = treeQueries.flatMap((query) => (query.data ? [query.data] : []));
  const treesLoading = curricula.isPending || treeQueries.some((query) => query.isPending);

  /* Students' questions: unread notes on the lessons they can open. */
  const noteQueries = useQueries({
    queries: openLessons(trees).map((lesson) => instructorDashboardQueries.unreadNotes(lesson.id)),
  });

  /* Submissions on every published assignment, shared with the curriculum pages. */
  const assignmentList = trees.flatMap((tree) =>
    publishedAssignments(tree).map((assignment) => ({ assignment, tree })),
  );
  const submissionQueries = useQueries({
    queries: assignmentList.map(({ assignment }) =>
      curriculumApis.instructor.queries.submissions(assignment.id),
    ),
  });

  const submittedTasks = useQuery(instructorQueries.weeklyTaskCount({ status: "SUBMITTED" }));
  const recentTasks = useQuery(instructorQueries.weeklyTasks({ page: 1, limit: 20 }));
  const sessions = useQuery(liveSessionQueries.list(upcomingRange(now, 31)));

  const instructorName = session.data?.user?.firstName ?? "Instructor";

  const waitingSubmissions = submissionQueries.reduce(
    (sum, query) => sum + (query.data ?? []).filter((s) => awaitsReview(s.status)).length,
    0,
  );
  const unreadQuestions = noteQueries.reduce((sum, query) => sum + (query.data ?? 0), 0);
  const sessionsToday = (sessions.data ?? []).filter(
    (s) =>
      (s.status === "live" || s.status === "upcoming") && isSameDay(Date.parse(s.startsAt), now),
  ).length;

  const metrics: {
    label: string;
    value: number;
    isLoading: boolean;
    isError: boolean;
    href?: string;
    icon: React.ElementType;
    iconBg: string;
    iconColor: string;
  }[] = [
    {
      label: "Pending reviews",
      value: (submittedTasks.data ?? 0) + waitingSubmissions,
      isLoading:
        submittedTasks.isPending || treesLoading || submissionQueries.some((q) => q.isPending),
      isError: submittedTasks.isError || submissionQueries.some((q) => q.isError),
      icon: Users,
      iconBg: "bg-surface-info-badge",
      iconColor: "text-icon-info",
    },
    {
      label: "Upcoming content",
      value: closedModules(trees).length,
      isLoading: treesLoading,
      isError: curricula.isError || treeQueries.some((q) => q.isError),
      href: "/instructor/curriculum",
      icon: Layers,
      iconBg: "bg-surface-success-badge",
      iconColor: "text-icon-success",
    },
    {
      label: "Student questions",
      value: unreadQuestions,
      isLoading: treesLoading || noteQueries.some((q) => q.isPending),
      isError: noteQueries.some((q) => q.isError),
      icon: HelpCircle,
      iconBg: "bg-surface-brand",
      iconColor: "text-icon-brand",
    },
    {
      label: "Live sessions today",
      value: sessionsToday,
      isLoading: sessions.isPending,
      isError: sessions.isError,
      href: "/instructor/live-sessions",
      icon: Video,
      iconBg: "bg-surface-error-badge",
      iconColor: "text-icon-error",
    },
  ];

  /* A track's curriculum is the one for the same track and cohort. */
  const treeFor = (trackId: string, cohortId: string): CurriculumTree | undefined =>
    trees.find((tree) => tree.trackId === trackId && tree.cohortId === cohortId);

  const tracks = assignments.map((assignment) => {
    const progress = deliveryProgress(treeFor(assignment.trackId, assignment.cohortId));
    const hasCurriculum = (curricula.data ?? []).some(
      (c) => c.trackId === assignment.trackId && c.cohortId === assignment.cohortId,
    );
    return {
      id: assignment.id,
      title: assignment.track?.name ?? "Assigned track",
      cohort: assignment.cohort?.name,
      studentsCount: assignment.counts?.students ?? 0,
      modulesCount: assignment.counts?.modules ?? progress.total,
      progress,
      next: !hasCurriculum
        ? "No curriculum yet"
        : progress.total === 0
          ? "Add your first module"
          : progress.next
            ? `Module ${progress.next.number} · ${progress.next.title}`
            : "Every module is open to students",
    };
  });

  const upcoming = upcomingItems({
    sessions: sessions.data ?? [],
    trees,
    trackNames,
    now,
    until: now + Number(ahead) * 86_400_000,
  }).slice(0, 6);
  const upcomingLoading = sessions.isPending || treesLoading;

  const activities = recentActivity({
    assignments: assignmentList.map(({ assignment, tree }, index) => ({
      title: assignment.title,
      trackName: trackNames.get(tree.trackId),
      submissions: submissionQueries[index]?.data ?? [],
    })),
    tasks: recentTasks.data?.items ?? [],
    now,
  });
  const activitiesLoading =
    recentTasks.isPending || treesLoading || submissionQueries.some((q) => q.isPending);

  return (
    <>
      <InstructorNavbar />
      <main className="flex flex-col bg-neutral-100 p-6 space-y-6">
        <div id="heading" className="flex flex-row w-full items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-neutral-800 tracking-tight">
              {session.isLoading ? (
                <Skeleton className="h-8 w-56 bg-neutral-200" />
              ) : (
                `${greeting()}, ${instructorName}`
              )}
            </h1>
            <p className="text-sm text-neutral-500 mt-0.5">
              Here&apos;s what&apos;s happening in your tracks today.
            </p>
          </div>

          <SelectInput
            aria-label="How far ahead to look"
            value={ahead}
            onChange={setAhead}
            options={windows}
            leadingIcon={<Calendar className="text-neutral-500" />}
            className="h-auto w-auto shrink-0 gap-2 rounded-lg border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700 shadow-xs hover:bg-neutral-200"
          />
        </div>

        <InstructorSetupChecklist />

        <div id="cards" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            const className =
              "flex items-start gap-3 rounded-xl border border-neutral-300 bg-neutral-50 h-[84px] p-4 shadow-xs";
            const content = (
              <>
                <div
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                    metric.iconBg
                  )}
                >
                  <Icon className={cn("h-4 w-4", metric.iconColor)} />
                </div>
                <div className="flex flex-col w-full">
                  <span className="text-xs font-medium text-neutral-600">
                    {metric.label}
                  </span>
                  {metric.isLoading ? (
                    <Skeleton className="h-6 w-12 mt-1 bg-neutral-200" />
                  ) : (
                    <span
                      className="text-xl font-bold text-neutral-800 mt-1"
                      title={metric.isError ? "Some of this couldn’t be loaded" : undefined}
                    >
                      {metric.isError && metric.value === 0 ? "—" : metric.value}
                    </span>
                  )}
                </div>
              </>
            );
            /* A card with somewhere to go is a link to it. */
            return metric.href ? (
              <Link
                key={metric.label}
                href={metric.href}
                className={cn(className, "transition-colors hover:border-border-strong")}
              >
                {content}
              </Link>
            ) : (
              <div key={metric.label} className={className}>
                {content}
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-neutral-300 bg-neutral-50 p-6 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-bold text-neutral-800">My Tracks</h2>
            <p className="text-xs text-neutral-500">
              How much of each curriculum is open to your students
            </p>
          </div>

          {myTracks.isLoading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="rounded-xl border border-neutral-300 p-5 space-y-4 bg-white"
                >
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-40 bg-neutral-200" />
                    <Skeleton className="h-3 w-36 bg-neutral-200" />
                  </div>
                  <div className="space-y-1.5">
                    <Skeleton className="h-2 w-full rounded-full bg-neutral-200" />
                    <Skeleton className="h-3 w-20 bg-neutral-200" />
                  </div>
                  <Skeleton className="h-3 w-36 bg-neutral-200" />
                </div>
              ))}
            </div>
          ) : tracks.length > 0 ? (
            <div className="space-y-4">
              {tracks.map((track) => (
                <div
                  key={track.id}
                  className="rounded-xl border border-neutral-300 p-5 space-y-4 bg-white"
                >
                  <div>
                    <h3 className="text-sm font-bold text-neutral-800">
                      {track.title}
                      {track.cohort && (
                        <span className="font-normal text-neutral-500"> · {track.cohort}</span>
                      )}
                    </h3>
                    <div className="text-xs text-neutral-500 mt-1">
                      {track.studentsCount} {track.studentsCount === 1 ? "student" : "students"} •{" "}
                      {track.modulesCount} {track.modulesCount === 1 ? "module" : "modules"}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div
                      role="progressbar"
                      aria-label={`${track.title} modules open to students`}
                      aria-valuenow={track.progress.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2 w-full rounded-full bg-neutral-200 overflow-hidden"
                    >
                      <div
                        className="h-full rounded-full bg-brand-primary"
                        style={{ width: `${track.progress.percent}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      {treesLoading ? (
                        <Skeleton className="h-3 w-24 bg-neutral-200" />
                      ) : (
                        <>
                          <span className="font-semibold text-neutral-800">
                            {track.progress.percent}% complete
                          </span>
                          <span className="text-neutral-500">
                            {track.progress.open} of {track.progress.total} modules open
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-neutral-600">
                    <span className="font-medium text-neutral-800">Next:</span>{" "}
                    {treesLoading ? "…" : track.next}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-brand mb-3">
                <FileClock className="h-7 w-7 text-icon-brand" />
              </div>
              <h3 className="text-sm font-semibold text-neutral-800">
                No tracks assigned yet
              </h3>
              <p className="text-xs text-neutral-500 max-w-xs mt-1">
                Once an admin assigns you a track, it will show up here.
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-neutral-300 bg-neutral-50 p-6 shadow-xs flex flex-col justify-between">
            <div className="flex items-start gap-3 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-error-badge text-icon-error">
                <Video className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-neutral-800">Upcoming</h2>
                <p className="text-xs text-neutral-500">
                  Items that may need your attention {windows[ahead].toLowerCase()}
                </p>
              </div>
            </div>

            {upcomingLoading ? (
              <RowsSkeleton />
            ) : upcoming.length > 0 ? (
              <div className="divide-y divide-neutral-200">
                {upcoming.map((item) => (
                  <Row
                    key={item.key}
                    title={
                      <>
                        {item.kind} <span className="font-normal text-neutral-400">•</span>{" "}
                        {item.title}
                      </>
                    }
                    detail={item.detail}
                    badge={item.badge}
                    tone={item.tone}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-brand mb-3">
                  <FileClock className="h-7 w-7 text-icon-brand" />
                </div>
                <h3 className="text-sm font-semibold text-neutral-800">
                  Nothing coming up
                </h3>
                <p className="text-xs text-neutral-500 max-w-xs mt-1">
                  Deadlines, content to publish and live sessions appear here.
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-neutral-300 bg-neutral-50 p-6 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-neutral-800">
                  Recent Activities
                </h2>
                <p className="text-xs text-neutral-500">The latest work from your students</p>
              </div>
              <Link
                href="/instructor/calendar"
                className="flex items-center gap-1.5 text-xs font-semibold text-text-brand hover:text-brand-primary-hover hover:underline"
              >
                <span>Schedule an activity</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {activitiesLoading ? (
              <RowsSkeleton />
            ) : activities.length > 0 ? (
              <div className="divide-y divide-neutral-200">
                {activities.map((activity) => (
                  <Row
                    key={activity.key}
                    title={activity.title}
                    detail={activity.detail}
                    badge={activity.badge}
                    tone={activity.tone}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-brand mb-3">
                  <Calendar className="h-7 w-7 text-icon-brand" />
                </div>
                <h3 className="text-sm font-semibold text-neutral-800">
                  No activity yet
                </h3>
                <p className="text-xs text-neutral-500 max-w-xs mt-1">
                  Submissions show up here as your students hand in work.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

function Row({
  title,
  detail,
  badge,
  tone,
}: {
  title: React.ReactNode;
  detail: string;
  badge: string;
  tone: keyof typeof badgeTones;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0 space-y-0.5">
        <p className="text-xs font-semibold text-neutral-800">{title}</p>
        <p className="text-xs text-neutral-500">{detail}</p>
      </div>
      <span
        className={cn(
          "rounded-full border px-2.5 py-0.5 text-[10px] font-medium shrink-0",
          badgeTones[tone],
        )}
      >
        {badge}
      </span>
    </div>
  );
}

function RowsSkeleton() {
  return (
    <div className="divide-y divide-neutral-200">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex items-center justify-between py-3.5 first:pt-0 last:pb-0"
        >
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-48 bg-neutral-200" />
            <Skeleton className="h-3 w-36 bg-neutral-200" />
          </div>
          <Skeleton className="h-5 w-14 rounded-full bg-neutral-200 shrink-0" />
        </div>
      ))}
    </div>
  );
}
