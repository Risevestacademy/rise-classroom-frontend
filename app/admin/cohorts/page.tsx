"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import {
  Add01,
  Cohorts as CohortsIcon,
  Track,
  UserMultiple,
} from "@/assets/icons";
import { AdminTopNav } from "@/components/AdminTopNav";
import { CohortActionsMenu } from "@/components/cohorts/CohortActionsMenu";
import { CohortStatusBadge } from "@/components/cohorts/CohortStatusBadge";
import { CohortTabs } from "@/components/cohorts/CohortTabs";
import { Skeleton } from "@/components/ui/skeleton";
import { SuccessToast } from "@/components/ui/toast";
import { getProgramOptionsErrorMessage } from "@/lib/admin";
import { cohortQueries } from "@/lib/cohorts";
import {
  averagePercentage,
  curriculumProgressQueries,
  enrollmentsIn,
} from "@/lib/curriculum-progress";
import { cn } from "@/lib/utils";
import { type CohortStatus, type CohortSummary } from "./cohort-data";

type Filter = "all" | CohortStatus;

type Toast = { title: string; message: string };

const filters = [
  { value: "all", label: "All cohorts" },
  { value: "active", label: "Active" },
  // Spelling kept from the design.
  { value: "upcoming", label: "Upcoming" },
  { value: "completed", label: "Completed" },
  { value: "terminated", label: "Terminated" },
] as const;

const cardSurface: Record<CohortStatus, string> = {
  active: "bg-brand-50",
  upcoming: "bg-info-surface",
  completed: "bg-success-surface",
  terminated: "bg-error-surface",
};

export default function CohortsPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string }>;
}) {
  const { created } = React.use(searchParams);
  const router = useRouter();
  const [filter, setFilter] = React.useState<Filter>("all");
  const [statusToast, setStatusToast] = React.useState<Toast | null>(null);
  const dismissStatusToast = React.useCallback(() => setStatusToast(null), []);
  const cohortsQuery = useQuery(cohortQueries.summaries());
  const cohorts = cohortsQuery.data ?? [];
  const progress = useQuery(curriculumProgressQueries.students());
  const progressOf = (cohortId: string) =>
    progress.data
      ? (averagePercentage(enrollmentsIn(progress.data, { cohortId })) ?? 0)
      : null;

  const dismissToast = React.useCallback(
    () => router.replace("/admin/cohorts", { scroll: false }),
    [router],
  );

  const visible =
    filter === "all"
      ? cohorts
      : cohorts.filter((cohort) => cohort.status === filter);

  return (
    <>
      <AdminTopNav 
        breadcrumb={["Academy", { label: "Cohorts", href: "/admin/cohorts" }]} 
      />
      <main className="min-w-0 flex-1 px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-text-primary">Cohorts</h1>
            <p className="mt-1 font-work text-sm text-text-secondary">
              Manage student groups and monitor their progress
            </p>
          </div>
          {cohorts.length > 0 && <CreateCohortLink />}
        </div>

        <CohortTabs
          label="Filter cohorts"
          tabs={filters}
          value={filter}
          onChange={setFilter}
          className="mt-6"
        />

        {cohortsQuery.isError ? (
          <p className="mt-8 font-work text-sm text-text-error">
            {getProgramOptionsErrorMessage(cohortsQuery.error)}
          </p>
        ) : cohortsQuery.isPending ? (
          <CohortCardsSkeleton />
        ) : visible.length === 0 ? (
          <EmptyState />
        ) : (
          <ul className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((cohort) => (
              <li key={cohort.id}>
                <CohortCard
                  cohort={cohort}
                  progress={progressOf(cohort.id)}
                  onStatusChanged={setStatusToast}
                />
              </li>
            ))}
          </ul>
        )}
      </main>

      {created && (
        <SuccessToast
          title="New Cohort created"
          message={
            <>
              &ldquo;{created}&rdquo; has been successfully created and added
              to cohorts
            </>
          }
          onDismiss={dismissToast}
        />
      )}

      {statusToast && (
        <SuccessToast
          title={statusToast.title}
          message={statusToast.message}
          onDismiss={dismissStatusToast}
        />
      )}
    </>
  );
}

function CreateCohortLink({ label = "Create cohort" }: { label?: string }) {
  return (
    <Link
      href="/admin/cohorts/create"
      data-tour="create-cohort"
      className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-lg bg-brand-primary px-4 text-sm font-medium text-white hover:bg-interactive-primary-hover"
    >
      <Add01 className="size-[18px]" />
      {label}
    </Link>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center px-4 pt-[231px] pb-16 text-center lg:-mr-8">
      <CohortsIcon className="size-[84px] text-brand-primary" />
      <p className="mt-[17px] text-2xl font-semibold text-text-primary">
        No cohort yet
      </p>
      <p className="mt-0.5 max-w-[372px] font-work text-sm text-text-secondary">
        Create your first cohort. Manage student groups and monitor their
        progress
      </p>
      <div className="mt-[23px]">
        {/* Label kept from the design. */}
        <CreateCohortLink label="Add cohort" />
      </div>
    </div>
  );
}

function CohortCard({
  cohort,
  progress,
  onStatusChanged,
}: {
  cohort: CohortSummary;
  /** The students' average curriculum progress; null until it's loaded. */
  progress: number | null;
  onStatusChanged: (toast: Toast) => void;
}) {
  const completed = cohort.status === "completed";
  const width = completed ? 100 : (progress ?? 0);

  return (
    <article
      className={cn(
        "relative rounded-3xl p-6 shadow-[0_1px_3px_rgb(0_0_0/0.15)]",
        cardSurface[cohort.status],
      )}
    >
      <div className="flex items-center justify-between">
        <CohortStatusBadge status={cohort.status} />
        <CohortActionsMenu cohort={cohort} onStatusChanged={onStatusChanged} />
      </div>

      <h2 className="mt-3 text-xl font-semibold text-text-primary">
        <Link
          href={`/admin/cohorts/${cohort.id}`}
          className="after:absolute after:inset-0 after:rounded-3xl"
        >
          {cohort.name}
        </Link>
      </h2>
      <p className="mt-1 font-work text-xs text-text-secondary">
        {cohort.startDate} - {cohort.endDate}
      </p>

      <div className="mt-4 flex gap-8">
        <CardStat icon={UserMultiple} value={cohort.students} label="Students" />
        <CardStat icon={Track} value={cohort.tracks} label="Tracks" />
      </div>

      <p className="mt-4 text-xs font-medium text-text-primary">
        {completed ? "Completed" : `${progress ?? "--"}% Complete`}
      </p>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-brand-100">
        <div
          className="fill-in h-full rounded-full bg-brand-primary"
          style={{ width: `${width}%` }}
        />
      </div>
      {countdown(cohort) && (
        <p className="mt-1 text-right font-work text-xs text-text-secondary">
          {countdown(cohort)}
        </p>
      )}
    </article>
  );
}

function CohortCardsSkeleton() {
  return (
    <ul aria-busy className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <li
          key={index}
          className="rounded-3xl bg-white p-6 shadow-[0_2px_4px_rgb(17_24_25/0.06)]"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="size-5" />
          </div>
          <Skeleton className="mt-3 h-7 w-40" />
          <Skeleton className="mt-1 h-4 w-20" />
          <div className="mt-4 flex gap-8">
            {Array.from({ length: 2 }).map((_, stat) => (
              <div key={stat} className="flex gap-3">
                <Skeleton className="size-6" />
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-6 w-8" />
                  <Skeleton className="h-4 w-16" />
                </div>
              </div>
            ))}
          </div>
          <Skeleton className="mt-3.5 h-4 w-24" />
          <Skeleton className="mt-1 h-2 w-full rounded-full" />
        </li>
      ))}
    </ul>
  );
}

/** Days to kick off for upcoming cohorts, days left for active ones, nothing once ended. */
function countdown(cohort: CohortSummary) {
  if (cohort.status === "upcoming") return `${cohort.daysToStart} days to kick off`;
  if (cohort.status === "active") return `${cohort.daysLeft} days left`;
  return null;
}

function CardStat({
  icon: Icon,
  value,
  label,
}: {
  icon: React.ComponentType<{ className?: string }>;
  value: number;
  label: string;
}) {
  return (
    <div className="grid grid-cols-[24px_auto] gap-x-3 gap-y-1">
      <Icon className="size-6 text-text-primary" />
      <p className="text-lg/6 font-semibold text-black">{value}</p>
      <p className="col-start-2 font-work text-[13px]/[18px] text-text-secondary">
        {label}
      </p>
    </div>
  );
}
