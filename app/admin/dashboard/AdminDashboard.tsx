"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Magnet } from "lucide-react";

import {
  UserMultiple,
  ListView,
  AlertCircle,
  ArrowRight01,
  ArrowRight02,
  Calendar03,
  File02,
  Mail02,
} from "@/assets/icons";
import { AdminTopNav } from "@/components/AdminTopNav";
import { trackStyles } from "@/components/cohorts/CohortOverview";
import { CircularProgress } from "@/components/ui/circular-progress";
import { Skeleton } from "@/components/ui/skeleton";
import { adminQueries } from "@/lib/admin";
import {
  attentionItems,
  attentionQueries,
  type AttentionItem,
} from "@/lib/admin-attention";
import { toUpcomingActivity } from "@/lib/admin-dashboard";
import { atRisk, averageScore, useCohortHealth } from "@/lib/admin-engagement";
import { atRiskThreshold, formatRate } from "@/lib/engagement";
import {
  liveSessionQueries,
  nextOfEachSeries,
  stillAhead,
  upcomingRange,
} from "@/lib/live-sessions";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { cohortQueries, trackKeyFor } from "@/lib/cohorts";
import { useSelectedCohort } from "@/lib/selected-cohort";
import { sessionQuery } from "@/lib/session-query";
import { cn, greeting } from "@/lib/utils";
import type { TrackKey } from "@/app/admin/cohorts/cohort-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MetricCard } from "@/components/MetricCard";
import { AdminSetupChecklist } from "@/components/admin-setup/AdminSetup";
import { DashboardEmptyState } from "@/components/DashboardEmptyState";
import { AllClearState } from "@/components/platform-admin/AllClearState";

const cardClass =
  "rounded-xl bg-surface-default shadow-[0_1px_3px_0_rgb(0_0_0/0.15)]";

/** Tile and text colours per track, as used on the dashboard. */
const trackTones: Record<TrackKey, { tile: string; text: string; bar: string }> = {
  design: { tile: "bg-surface-brand", text: "text-text-success", bar: "bg-brand-primary" },
  frontend: { tile: "bg-surface-brand", text: "text-text-info", bar: "bg-text-info" },
  backend: { tile: "bg-[#fdeafc]", text: "text-[#960b93]", bar: "bg-[#960b93]" },
  mobile: { tile: "bg-[#fdeafc]", text: "text-[#960b93]", bar: "bg-[#960b93]" },
};

/** Track Health keeps the brand colour for design. */
const healthIconTones: Record<TrackKey, string> = {
  design: "text-brand-primary",
  frontend: "text-text-info",
  backend: "text-[#960b93]",
  mobile: "text-[#960b93]",
};

/** Rows in Upcoming Activities, as many as the design shows. */
const UPCOMING_COUNT = 4;

const dateTones = [
  "bg-surface-brand text-text-success",
  "bg-surface-brand text-text-info",
  "bg-[#fdeafc] text-[#960b93]",
];

/**
 * The admin dashboard. The server loads its figures first; with `loading` it
 * only shows the skeletons, for while that happens.
 */
export function AdminDashboard({ loading = false }: { loading?: boolean }) {
  const router = useRouter();
  const session = useQuery(sessionQuery());
  const { cohortId, isReady: cohortReady } = useSelectedCohort();
  const isReady = cohortReady && !loading;
  const participants = useQuery({
    ...adminQueries.userCount({ role: "STUDENT", status: "ACTIVE", cohortId }),
    enabled: isReady,
  });
  const allActiveTracks = useQuery({
    ...adminQueries.tracks("ACTIVE"),
    enabled: !loading,
  });
  // The API can't filter tracks by cohort, so this works out which ones it runs.
  const cohortTracks = useQuery({
    ...cohortQueries.trackIds(cohortId ?? ""),
    enabled: Boolean(cohortId) && !loading,
  });
  const activeTracks = {
    isPending:
      allActiveTracks.isPending ||
      !isReady ||
      (Boolean(cohortId) && cohortTracks.isPending),
    isError: allActiveTracks.isError || cohortTracks.isError,
  };

  const tracks = (allActiveTracks.data ?? []).filter(
    (track) => !cohortId || (cohortTracks.data ?? []).includes(track.id),
  );
  const health = useCohortHealth(
    cohortId,
    tracks.map((track) => track.id),
    isReady && !activeTracks.isPending && !activeTracks.isError,
  );
  const healthPending = activeTracks.isPending || health.isPending;
  const programHealth = averageScore(health.students);
  const atRiskCount = atRisk(health.students).length;
  const now = useCurrentMinute();
  // Fixed when the dashboard opens, so the query isn't refetched every minute.
  const [range] = React.useState(() => upcomingRange(Date.now()));
  const liveSessions = useQuery({
    ...liveSessionQueries.list(range),
    enabled: !loading,
  });
  const upcoming =
    now === null || liveSessions.isPending
      ? null
      : stillAhead(nextOfEachSeries(liveSessions.data ?? []), now)
          .slice(0, UPCOMING_COUNT)
          .map((item) => toUpcomingActivity(item, now));
  const adminName = session.data?.user.firstName ?? "Admin";
  // A cohort with no participants has no activity to report on yet.
  const isEmpty = participants.isSuccess && participants.data === 0;
  const noTracks =
    !activeTracks.isPending && !activeTracks.isError && tracks.length === 0;

  return (
    <>
      <AdminTopNav />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        {/* Capped so cards don't stretch apart on wide screens. */}
        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl leading-8 font-semibold text-text-primary">
                {session.isPending ? (
                  <Skeleton className="h-8 w-64" />
                ) : (
                  `${greeting()}, ${adminName}`
                )}
              </h1>
              <p className="mt-1 font-work text-sm text-text-secondary">
                Here&apos;s what&apos;s happening across your program
              </p>
            </div>
            {/* PENDING-BACKEND: nothing on the dashboard can be filtered by date yet. */}
            {/* <button
              type="button"
              className="flex h-10 items-center gap-2 rounded-lg border border-border-default bg-surface-default px-4 text-sm font-medium text-text-primary"
            >
              <Calendar03 className="size-5" />
              This week
              <ArrowDown01 className="size-5" />
            </button> */}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Participants"
              value={isEmpty ? "--" : participants.data}
              isPending={participants.isPending}
              isError={participants.isError}
              description={
                isEmpty ? "No participants yet" : "Total active participants"
              }
              icon={UserMultiple}
              iconClassName="bg-surface-brand text-text-info"
            />
            <MetricCard
              title="Active Tracks"
              value={noTracks ? "--" : tracks.length}
              isPending={activeTracks.isPending}
              isError={activeTracks.isError}
              description={
                noTracks ? "No added tracks" : "Active learning tracks"
              }
              icon={ListView}
              iconClassName="bg-surface-brand text-text-success"
            />
            <MetricCard
              title="Engagement"
              value={isEmpty ? "--" : formatRate(programHealth)}
              isPending={healthPending}
              isError={Boolean(health.error)}
              description={
                isEmpty || programHealth === null
                  ? "No engagement yet"
                  : "Attendance and assignments"
              }
              icon={Magnet}
              iconClassName="bg-[#fdeafc] text-[#960b93]"
            />
            {/* PENDING-BACKEND: nothing says when a student became at risk, so
              there's no "new this week". */}
            <MetricCard
              title="At Risk"
              value={isEmpty || programHealth === null ? "--" : atRiskCount}
              isPending={healthPending}
              isError={Boolean(health.error)}
              description={
                isEmpty ? "No added student yet" : "Students needing attention"
              }
              icon={AlertCircle}
              iconClassName="bg-surface-error-badge text-text-error"
            />
          </div>

          {isEmpty ? (
            <AdminSetupChecklist fallback={<DashboardEmptyState />} />
          ) : (
            <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[657fr_463fr] xl:items-start">
              {/* Each column stacks on its own so a tall card leaves no gap. */}
              <div className="contents xl:flex xl:flex-col xl:gap-4">
                <section className={cn(cardClass, "order-1 xl:order-none flex flex-col gap-6 p-6")}>
                  <CardHeader
                    title="Program Health"
                    subtitle="Overall program health across all tracks"
                  />

                  <div className="flex flex-col items-center gap-12 md:flex-row md:items-start">
                    <CircularProgress
                      value={programHealth ?? 0}
                      size={180}
                      strokeWidth={14}
                      trackClassName="text-surface-subtle"
                      progressClassName="text-icon-brand"
                    >
                      <div className="flex flex-col items-center">
                        <span className="text-[32px] leading-10 font-semibold text-text-primary">
                          {healthPending ? "--" : formatRate(programHealth)}
                        </span>
                        <span className="font-work text-sm text-text-secondary">
                          Overall health
                        </span>
                      </div>
                    </CircularProgress>

                    <div className="w-full flex-1">
                      <h3 className="text-lg leading-6 font-semibold text-text-primary">
                        Track Health
                      </h3>
                      <div className="mt-4 flex flex-col gap-2">
                        {healthPending ? (
                          Array.from({ length: 4 }).map((_, index) => (
                            <Skeleton key={index} className="h-8 w-full" />
                          ))
                        ) : tracks.length === 0 ? (
                          <p className="font-work text-sm text-text-muted">
                            No active tracks to report on yet.
                          </p>
                        ) : (
                          tracks.map((track, index) => {
                            const key = trackKeyFor(track.name, index);
                            const Icon = trackStyles[key].icon;
                            const score = averageScore(health.byTrack.get(track.id) ?? []);
                            return (
                              <div key={track.id} className="flex h-8 items-center gap-3">
                                <span
                                  className={cn(
                                    "flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-brand",
                                    healthIconTones[key],
                                  )}
                                >
                                  <Icon className="size-5" />
                                </span>
                                <span className="w-28 shrink-0 truncate font-work text-sm font-medium text-text-primary sm:w-[133px]">
                                  {track.name}
                                </span>
                                <div className="h-2 flex-1 rounded-full bg-brand-100">
                                  <div
                                    className={cn("fill-in h-2 rounded-full", trackTones[key].bar)}
                                    style={{ width: `${score ?? 0}%` }}
                                  />
                                </div>
                                <span className="w-[30px] shrink-0 text-right font-work text-sm font-medium text-text-primary">
                                  {formatRate(score)}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Hidden with the Reports page.
                  <div className="mt-auto flex justify-end">
                    <Button onClick={() => {router.push("/admin/reports")}} variant="tertiary" size="sm">
                      View detailed progress
                      <ArrowRight02 className="size-4" />
                    </Button>
                  </div> */}
                </section>

                <section className={cn(cardClass, "order-3 xl:order-none flex flex-col gap-3 p-6")}>
                  <CardHeader
                    title="Tracks"
                    subtitle="Who's on each track in this cohort"
                    action={<Button onClick={() => {router.push("/admin/tracks")}} variant="tertiary" size="sm">
                      View all
                      <ArrowRight02 className="size-4" />
                    </Button>}
                  />
                  <TrackOverview
                    cohortId={cohortId}
                    enabled={isReady}
                    tracks={activeTracks.isPending ? null : tracks}
                    tracksFailed={activeTracks.isError}
                  />
                </section>
              </div>

              <div className="contents xl:flex xl:flex-col xl:gap-4">
                <section className={cn(cardClass, "order-2 xl:order-none flex flex-col gap-6 p-6 xl:min-h-[390px]")}>
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-brand text-text-error">
                      <AlertCircle className="size-5" />
                    </span>
                    <CardHeader
                      title="Attention Required"
                      subtitle="Items that may need your attention"
                    />
                  </div>

                  {/* PENDING-BACKEND: check-ins and grading need submission data. */}
                  <AttentionList
                    cohortId={cohortId}
                    enabled={isReady}
                    tracks={activeTracks.isPending ? null : tracks}
                    atRiskCount={healthPending || health.error ? null : atRiskCount}
                  />

                  {/* Hidden with the Reports page.
                  <div className="mt-auto flex justify-end">
                    <Button onClick={() => {router.push("/admin/reports")}} variant="tertiary" size="sm">
                      View all
                      <ArrowRight02 className="size-4" />
                    </Button>
                  </div> */}
                </section>

                <section className={cn(cardClass, "order-4 xl:order-none flex flex-col gap-3 p-6")}>
                  <CardHeader
                    title="Upcoming Activites"
                    subtitle="What's coming up next"
                    action={<Button onClick={() => {router.push("/admin/calendar")}} variant="tertiary" size="sm">
                      View Calendar
                      <ArrowRight02 className="size-4" />
                    </Button>}
                  />
                  {upcoming === null ? (
                    <div className="flex flex-col gap-2">
                      {Array.from({ length: 3 }, (_, index) => (
                        <Skeleton key={index} className="h-14 w-full" />
                      ))}
                    </div>
                  ) : upcoming.length === 0 ? (
                    <p className="font-work text-sm text-text-muted">
                      {liveSessions.isError
                        ? "Couldn't load upcoming activities."
                        : "Nothing scheduled yet."}
                    </p>
                  ) : (
                  <ul className="flex flex-col gap-2">
                    {upcoming.map((item, index) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 border-b border-border-default p-2 last:border-b-0"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={cn(
                              "flex h-12 w-[51px] shrink-0 flex-col items-center justify-center rounded-lg",
                              dateTones[index % dateTones.length],
                            )}
                          >
                            <span className="font-work text-sm font-medium">{item.month}</span>
                            <span className="text-lg leading-6 font-semibold">{item.day}</span>
                          </span>
                          <div className="flex min-w-0 flex-col gap-1">
                            <p className="truncate font-work text-sm text-text-primary">
                              {item.title}
                            </p>
                            <p className="font-work text-[13px] leading-[18px] text-text-secondary">
                              {item.scope}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-work text-[13px] leading-[18px] text-text-muted">
                          {item.when}
                        </span>
                      </li>
                    ))}
                  </ul>
                  )}
                </section>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

/**
 * The cohort's active tracks: how many students, instructors and mentors each
 * has, and whether its curriculum is published. Staff and curricula come from
 * the attention snapshot, so only the student counts are extra requests.
 */
function TrackOverview({
  cohortId,
  enabled,
  tracks,
  tracksFailed,
}: {
  cohortId?: string;
  enabled: boolean;
  /** The cohort's tracks, or null while they load. */
  tracks: { id: string; name: string }[] | null;
  tracksFailed: boolean;
}) {
  const snapshot = useQuery({
    ...attentionQueries.snapshot(cohortId ?? ""),
    enabled: enabled && Boolean(cohortId),
  });
  const students = useQueries({
    queries: (tracks ?? []).map((track) => ({
      ...adminQueries.userCount({ role: "STUDENT", cohortId, trackId: track.id }),
      enabled,
    })),
  });

  if (tracksFailed || snapshot.isError) {
    return (
      <p className="font-work text-sm text-text-muted">
        Couldn&apos;t load this cohort&apos;s tracks.
      </p>
    );
  }
  if (!tracks || (cohortId && !snapshot.data)) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (tracks.length === 0) {
    return (
      <p className="font-work text-sm text-text-muted">
        No active tracks in this cohort yet.
      </p>
    );
  }

  return (
    <ul className="flex flex-col [&>li:last-child>a]:border-b-0">
      {tracks.map((track, index) => {
        const key = trackKeyFor(track.name, index);
        const Icon = trackStyles[key].icon;
        const staff = snapshot.data?.staffByTrack.get(track.id);
        const studentCount = students[index]?.data;
        const published = snapshot.data?.publishedCurriculumTrackIds.has(track.id);
        return (
          <li key={track.id}>
            <Link
              href={`/admin/tracks/${track.id}`}
              className="flex items-center justify-between gap-3 border-b border-border-default p-2 hover:bg-neutral-50"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-lg bg-surface-brand",
                    healthIconTones[key],
                  )}
                >
                  <Icon className="size-6" />
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="truncate font-work text-sm text-text-primary">
                    {track.name}
                  </span>
                  <span className="font-work text-[13px] leading-[18px] text-text-secondary">
                    {studentCount === undefined
                      ? "-- students"
                      : plural(studentCount, "student")}
                    {" · "}
                    {plural(staff?.instructors ?? 0, "instructor")}
                    {" · "}
                    {plural(staff?.mentors ?? 0, "mentor")}
                  </span>
                </span>
              </span>
              <Badge
                variant="light"
                status={published ? "success" : "warning"}
                className="shrink-0 font-medium"
              >
                {published ? "Curriculum published" : "Not published"}
              </Badge>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const attentionIcons: Record<AttentionItem["kind"], React.ComponentType<{ className?: string }>> = {
  students: AlertCircle,
  staffing: UserMultiple,
  curriculum: File02,
  invites: Mail02,
  cohort: Calendar03,
};

const attentionTones: Record<AttentionItem["tone"], string> = {
  error: "text-text-error",
  warning: "text-text-warning",
  info: "text-text-info",
};

/** Items are ordered most urgent first; the card shows only the top few. */
const maxAttentionItems = 5;

function AttentionList({
  cohortId,
  enabled,
  tracks,
  atRiskCount,
}: {
  cohortId?: string;
  enabled: boolean;
  /** The cohort's tracks, or null while they load. */
  tracks: { id: string; name: string }[] | null;
  /** Null until it's known. */
  atRiskCount: number | null;
}) {
  const snapshot = useQuery({
    ...attentionQueries.snapshot(cohortId ?? ""),
    enabled: enabled && Boolean(cohortId),
  });

  const items =
    snapshot.data && tracks
      ? [
          ...(atRiskCount && cohortId ? [atRiskItem(cohortId, atRiskCount)] : []),
          ...attentionItems(snapshot.data, tracks),
        ].slice(0, maxAttentionItems)
      : null;

  if (snapshot.isError) {
    return (
      <p className="font-work text-sm text-text-muted">
        Couldn&apos;t check what needs your attention.
      </p>
    );
  }
  if (cohortId && !items) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <AllClearState
        title="You're all caught up"
        description="Nothing in this cohort needs your attention right now."
      />
    );
  }

  return (
    <ul className="flex flex-col [&>li:last-child>a]:border-b-0">
      {items.map((item) => (
        <AttentionRow
          key={item.id}
          href={item.href}
          icon={attentionIcons[item.kind]}
          iconClassName={attentionTones[item.tone]}
          title={item.title}
          subtitle={item.subtitle}
        />
      ))}
    </ul>
  );
}

function atRiskItem(cohortId: string, count: number): AttentionItem {
  return {
    id: "at-risk",
    kind: "students",
    tone: "error",
    title: `${plural(count, "student")} at risk`,
    subtitle: `Under ${atRiskThreshold}% on attendance and assignments`,
    href: `/admin/cohorts/${cohortId}?tab=students`,
  };
}

function AttentionRow({
  href,
  icon: Icon,
  iconClassName,
  title,
  subtitle,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClassName: string;
  title: string;
  subtitle: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-4 border-b border-border-default px-4 py-3 hover:bg-neutral-50"
      >
        <span className="flex min-w-0 flex-1 items-start gap-3">
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-brand",
              iconClassName,
            )}
          >
            <Icon className="size-4" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="font-work text-sm text-text-primary">{title}</span>
            <span className="font-work text-xs text-text-secondary">
              {subtitle}
            </span>
          </span>
        </span>
        <ArrowRight01 className="size-5 shrink-0 text-icon-primary" />
      </Link>
    </li>
  );
}

function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl leading-7 font-semibold text-text-primary">{title}</h2>
        <p className="font-work text-sm text-text-secondary">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
