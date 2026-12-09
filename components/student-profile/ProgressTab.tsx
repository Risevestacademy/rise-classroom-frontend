"use client";

import * as React from "react";
import Link from "next/link";
import { Menu } from "@base-ui/react/menu";

import { File01, MoreHorizontal } from "@/assets/icons";
import { CohortEmptyState } from "@/components/cohorts/CohortEmptyState";
import { Button } from "@/components/ui/button";
import type { AdminUser, LearningProgress } from "@/lib/admin";
import {
  lessonCount,
  moduleLearningItems,
  useStudentAssignments,
  useStudentProgress,
  type LearningItem,
  type ModuleProgress,
  type StudentAssignment,
} from "@/lib/student-profile";
import { cn } from "@/lib/utils";
import { formatDue, statusBadge } from "./AssignmentsTab";
import { BrandBadge, Card, CardHeader, ProgressBar } from "./shared";
import { ProgressTabSkeleton } from "./skeletons";

export function ProgressTab({
  student,
  track,
  cohort,
}: {
  student: AdminUser;
  track?: string;
  cohort?: string;
}) {
  const { isPending, error, progress } = useStudentProgress(student);
  const { assignments } = useStudentAssignments(student);

  if (isPending) return <ProgressTabSkeleton />;
  if (error) {
    return (
      <CohortEmptyState
        icon={File01}
        title="Couldn't load progress"
        description={error.message}
      />
    );
  }
  if (!progress || progress.modules.length === 0) {
    return (
      <CohortEmptyState
        icon={File01}
        title="No modules yet"
        description="Progress shows here once the track's curriculum has published modules."
      />
    );
  }

  return (
    <Modules
      modules={progress.modules}
      assignments={assignments}
      overall={progress.overall}
      lessons={progress.lessons}
      track={track}
      cohort={cohort}
    />
  );
}

const percentLabel = (value: number | null) =>
  value === null ? "--" : `${value}%`;

function Modules({
  modules,
  assignments,
  overall,
  lessons,
  track,
  cohort,
}: {
  modules: ModuleProgress[];
  assignments: StudentAssignment[];
  overall: number | null;
  lessons: LearningProgress | null;
  track?: string;
  cohort?: string;
}) {
  const [moduleId, setModuleId] = React.useState(modules[0].id);
  const current = modules.find((item) => item.id === moduleId) ?? modules[0];
  const items = moduleLearningItems(current, assignments);
  const trackName = track ? `${track} Track` : "Track";

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,309fr)_minmax(0,811fr)]">
      <Card className="gap-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h2
              title={trackName}
              className="truncate text-lg/6 font-semibold text-text-primary"
            >
              {trackName}
            </h2>
            {cohort && (
              <p className="truncate font-work text-[13px]/[18px] text-text-secondary">
                {cohort}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col gap-1 text-right">
            <p className="text-lg/6 font-semibold text-text-primary">
              {percentLabel(overall)}
            </p>
            <p className="font-work text-[13px]/[18px] text-text-secondary">
              Overall progress
            </p>
          </div>
        </div>
        <ProgressBar value={overall ?? 0} />
        {lessons && (
          <p className="font-work text-[13px]/[18px] text-text-secondary">
            {lessons.completedLessons} of {lessons.totalLessons} lessons completed
          </p>
        )}

        <ul className="flex flex-col">
          {modules.map((item) => {
            const active = item.id === current.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setModuleId(item.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 p-2 text-left",
                    active
                      ? "rounded-lg bg-brand-100"
                      : "border-b border-border-default hover:bg-surface-background",
                  )}
                >
                  <span className="flex min-w-0 flex-col gap-1">
                    <span
                      className={cn(
                        "text-base font-medium",
                        active ? "text-text-primary" : "text-text-secondary",
                      )}
                    >
                      {item.label}
                    </span>
                    <span className="truncate font-work text-sm text-text-primary">
                      {item.name}
                    </span>
                  </span>
                  <span className="shrink-0 font-work text-sm font-medium tracking-[-0.01em] text-text-primary">
                    {item.progress === null
                      ? lessonCount(item.total)
                      : `${item.progress}%`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="flex min-w-0 flex-col gap-4">
        <Card className="gap-3">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex max-w-[449px] min-w-0 flex-col gap-3">
              <p className="font-work text-sm font-medium text-text-secondary">
                {current.label}
              </p>
              <div className="flex flex-col gap-1">
                <h2 className="text-xl font-semibold text-text-primary">
                  {current.name}
                </h2>
                {current.description && (
                  <p className="line-clamp-2 font-work text-sm text-text-secondary">
                    {current.description}
                  </p>
                )}
              </div>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-1 md:w-[191px]">
              <div className="flex items-center gap-3">
                <span className="text-base font-medium text-black">
                  {percentLabel(current.progress)}
                </span>
                <ProgressBar value={current.progress ?? 0} className="flex-1" />
              </div>
              <p className="font-work text-sm text-text-secondary">
                {current.progress === null
                  ? lessonCount(current.total)
                  : `${current.completed} of ${current.total} learning items completed`}
              </p>
            </div>
          </div>
        </Card>

        <section className="flex flex-col gap-3 rounded-xl bg-surface-subtle p-6 shadow-[0_1px_3px_rgb(0_0_0/0.15)]">
          <CardHeader
            size="h4"
            title="Learning items"
            subtitle="Lessons, assignments and quizzes in this module."
          />
          {items.length === 0 ? (
            <p className="py-10 text-center font-work text-sm text-text-secondary">
              No learning items to show for this module yet.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <LearningItemCard key={item.id} item={item} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function LearningItemCard({ item }: { item: LearningItem }) {
  if (item.kind === "lesson") {
    return (
      <ItemCard
        badge={
          item.completed
            ? { label: "Completed", className: "text-text-success" }
            : { label: "Not started", className: "text-text-default-badge" }
        }
        title={item.title}
        kind="Lesson"
        lines={[`Lesson ${item.number}`]}
      />
    );
  }

  const { assignment } = item;
  return (
    <ItemCard
      badge={statusBadge[assignment.status]}
      title={assignment.title}
      kind="Assignment"
      lines={[formatDue(assignment.dueAt), assignment.dueContext]}
      score={
        assignment.score === undefined
          ? undefined
          : `${assignment.score}/${assignment.outOf}`
      }
      href={assignment.href}
    />
  );
}

function ItemCard({
  badge,
  title,
  kind,
  lines,
  score,
  href,
}: {
  badge: { label: string; className: string };
  title: string;
  kind: string;
  lines: string[];
  score?: string;
  href?: string;
}) {
  return (
    <li className="flex min-h-[208px] flex-col justify-between gap-4 rounded-xl bg-surface-default p-4 shadow-[0_1px_3px_rgb(0_0_0/0.15)]">
      <div className="flex flex-col gap-3">
        <div className="flex min-h-8 items-center justify-between gap-2">
          <BrandBadge className={badge.className}>{badge.label}</BrandBadge>
          {href && <LearningItemMenu title={title} href={href} />}
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-lg/6 font-semibold text-black">{title}</p>
          <p className="text-sm font-medium text-text-secondary">{kind}</p>
        </div>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="flex flex-col gap-1 text-sm font-medium text-text-secondary">
          {lines.filter(Boolean).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        {score && <BrandBadge className="text-text-info">{score}</BrandBadge>}
      </div>
    </li>
  );
}

/** The "…" menu on an assignment, leading to it in the curriculum. */
function LearningItemMenu({ title, href }: { title: string; href: string }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        render={
          <Button
            variant="tertiary"
            size="icon-sm"
            aria-label={`${title} options`}
            className="text-icon-primary border-none"
          />
        }
      >
        <MoreHorizontal className="size-4" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} className="z-50">
          <Menu.Popup className="bg-surface-subtle font-work text-sm text-text-primary shadow-[0_1px_3px_rgb(0_0_0/0.15)] outline-none">
            <Menu.Item
              render={<Link href={href} />}
              className="flex cursor-pointer p-2.5 outline-none data-highlighted:bg-neutral-200"
            >
              View assignment
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
