"use client";

import * as React from "react";
import { useQueries } from "@tanstack/react-query";
import { Button } from "../ui/button";
import { ArrowLeft01, ArrowRight01, Calendar03 } from "@/assets/icons";
import { cn } from "@/lib/utils";
import {
  activityLabels,
  addMonths,
  currentMonth,
  dayEngagement,
  engagementLevelLabels,
  engagementLevels,
  engagementQuery,
  engagementRate,
  formatRate,
  formatSessionTime,
  isFutureMonth,
  monthParam,
  type CalendarMonth,
  type EngagementDay,
  type EngagementSource,
  type StudentEngagement,
} from "@/lib/engagement";
import {
  BrandBadge,
  Card,
  CardHeader,
  EngagementGrid,
  engagementCell,
} from "./shared";
import { EngagementGridSkeleton } from "./skeletons";

const monthsDesktop = 4;
const monthsMobile = 1;

/* Matches Tailwind's `sm` breakpoint (640px). */
const mobileQuery = "(max-width: 639px)";

const navButtonClass =
  "flex size-10 shrink-0 items-center justify-center rounded-full border border-border-default bg-interactive-secondary-default text-text-primary hover:bg-interactive-secondary-hover disabled:opacity-50";

function subscribeMobile(onChange: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useIsMobile() {
  return React.useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(mobileQuery).matches,
    () => false,
  );
}

function shortMonth(year: number, month: number) {
  return new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "short",
  });
}

function monthIndex(year: number, month: number) {
  return year * 12 + month;
}

function formatRange(start: CalendarMonth, count: number) {
  const first = start;
  const last = addMonths(start, count - 1);

  if (count === 1) {
    return `${shortMonth(first.year, first.month)} ${first.year}`;
  }

  return first.year === last.year
    ? `${shortMonth(first.year, first.month)} - ${shortMonth(last.year, last.month)} ${last.year}`
    : `${shortMonth(first.year, first.month)} ${first.year} - ${shortMonth(last.year, last.month)} ${last.year}`;
}

/* A student's engagement, a month at a time: the live classes they attended
   and the assignments they handed in. The range ends on the current month to
   start with; four months show on desktop and one on a phone. */
export function EngagementTab({
  firstName,
  source,
}: {
  firstName: string;
  source: EngagementSource;
}) {
  /* The last month shown, so the current month stays in view on any screen. */
  const [end, setEnd] = React.useState(() => currentMonth());
  const isMobile = useIsMobile();
  const monthCount = isMobile ? monthsMobile : monthsDesktop;
  const start = addMonths(end, -(monthCount - 1));

  const months = Array.from({ length: monthCount }, (_, index) =>
    addMonths(start, index),
  );
  const queries = useQueries({
    queries: months.map((month) => ({
      ...engagementQuery(source, monthParam(month)),
      enabled: !isFutureMonth(month),
    })),
  });
  const atLatest = isFutureMonth(addMonths(end, 1));

  return (
    <Card className="gap-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <CardHeader
          title="Engagement"
          subtitle={`Live classes and assignment activity for ${firstName}.`}
          subtitleClassName="text-text-primary"
        />
        <div className="flex w-full items-center gap-3 sm:w-auto sm:shrink-0">
          <Button
            type="button"
            aria-label="Previous months"
            onClick={() => setEnd(addMonths(end, -monthCount))}
            className={navButtonClass}
          >
            <ArrowLeft01 className="size-5" />
          </Button>
          <MonthRangePicker
            start={start}
            count={monthCount}
            onChange={(next) => setEnd(addMonths(next, monthCount - 1))}
          />
          <Button
            type="button"
            aria-label="Next months"
            disabled={atLatest}
            onClick={() => setEnd(addMonths(end, monthCount))}
            className={navButtonClass}
          >
            <ArrowRight01 className="size-5" />
          </Button>
        </div>
      </div>

      <div className="flex gap-5 sm:overflow-x-auto">
        {months.map((month, index) => (
          <MonthColumn
            key={monthParam(month)}
            month={month}
            query={queries[index]}
          />
        ))}
      </div>

      <div className="h-px bg-border-default" />

      <ul className="flex flex-wrap gap-3">
        {engagementLevels.map((level) => (
          <li
            key={level}
            className="flex items-center gap-2 text-sm font-medium text-text-secondary"
          >
            <span className={cn("size-4 rounded-sm", engagementCell[level])} />
            {engagementLevelLabels[level]}
          </li>
        ))}
      </ul>
      <p className="-mt-5 font-work text-xs text-text-secondary">
        A day counts as engaged when {firstName} attended class or handed in
        work, and missed when they skipped a class or an assignment.
      </p>
    </Card>
  );
}

function MonthColumn({
  month,
  query,
}: {
  month: CalendarMonth;
  query: {
    data?: StudentEngagement;
    isLoading: boolean;
    error: Error | null;
  };
}) {
  const { year, month: monthOfYear } = month;
  const name = new Date(year, monthOfYear, 1).toLocaleDateString("en-US", {
    month: "long",
  });
  const label = shortMonth(year, monthOfYear);
  const dayCount = new Date(year, monthOfYear + 1, 0).getDate();
  const byDay = new Map(
    (query.data?.days ?? []).map((day) => [day.dayOfMonth, day]),
  );
  const days = Array.from({ length: dayCount }, (_, index) => {
    const day = byDay.get(index + 1);
    return day ? dayEngagement(day) : "none";
  });
  const summary = query.data?.summary;
  const settled = summary ? summary.assignmentsSubmitted + summary.assignmentsMissed : 0;

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 sm:w-[258px] sm:shrink-0">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg/6 font-semibold text-black">{name}</h3>
        {summary && (summary.totalSessions > 0 || settled > 0) && (
          <p className="font-work text-xs text-text-secondary">
            <span className="font-medium text-text-primary">
              {formatRate(engagementRate(summary))} engaged
            </span>
            {summary.totalSessions > 0 &&
              ` · ${summary.sessionsPresent}/${summary.totalSessions} classes`}
            {settled > 0 && ` · ${summary.assignmentsSubmitted}/${settled} assignments`}
          </p>
        )}
      </div>
      {query.isLoading ? (
        <EngagementGridSkeleton size="large" />
      ) : query.error ? (
        <p role="alert" className="font-work text-sm text-text-error">
          Couldn&apos;t load {name}: {query.error.message}
        </p>
      ) : (
        <EngagementGrid
          size="large"
          monthLabel={label}
          leadingBlanks={new Date(year, monthOfYear, 1).getDay()}
          days={days}
          details={(dayOfMonth) => {
            const day = byDay.get(dayOfMonth);
            return day && hasDetails(day) ? (
              <DaySummary
                date={new Date(year, monthOfYear, dayOfMonth)}
                day={day}
              />
            ) : null;
          }}
        />
      )}
    </div>
  );
}

function hasDetails(day: EngagementDay) {
  return day.sessions.length > 0 || day.assignments.activities.length > 0;
}

const monthNames = Array.from({ length: 12 }, (_, month) =>
  shortMonth(2000, month),
);

/* Trigger + popover for choosing the first month of the range.
   The last month is derived from `count` (4 on desktop, 1 on mobile). */
function MonthRangePicker({
  start,
  count,
  onChange,
}: {
  start: { year: number; month: number };
  count: number;
  onChange: (next: { year: number; month: number }) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [pickerYear, setPickerYear] = React.useState(start.year);
  const [hovered, setHovered] = React.useState<number | null>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  const close = React.useCallback(() => {
    setOpen(false);
    setHovered(null);
  }, []);

  React.useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) close();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  const startIndex = monthIndex(start.year, start.month);
  /* While hovering, preview the range the hovered month would produce. */
  const previewIndex = hovered ?? startIndex;
  const previewStart = {
    year: Math.floor(previewIndex / 12),
    month: previewIndex % 12,
  };

  function toggle() {
    if (open) {
      close();
      return;
    }
    setPickerYear(start.year);
    setOpen(true);
  }

  function select(month: number) {
    onChange({ year: pickerYear, month });
    close();
    triggerRef.current?.focus();
  }

  return (
    <div
      ref={rootRef}
      className="relative flex min-w-0 flex-1 justify-center sm:flex-none"
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
        className="flex h-10 w-full items-center justify-center gap-1 rounded-lg cursor-pointer border border-border-default bg-surface-default px-2 py-1 font-work text-sm text-text-primary hover:bg-interactive-secondary-hover sm:w-auto"
      >
        <Calendar03 className="size-5 text-icon-secondary" />
        {formatRange(start, count)}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Select start month"
          className="absolute top-full left-1/2 z-20 mt-2 flex w-[280px] -translate-x-1/2 flex-col gap-4 rounded-xl border border-border-default bg-surface-default p-4 shadow-lg sm:right-0 sm:left-auto sm:translate-x-0"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous year"
              onClick={() => setPickerYear((year) => year - 1)}
              className={cn(navButtonClass, "size-8")}
            >
              <ArrowLeft01 className="size-4" />
            </button>
            <span className="font-work text-sm font-semibold text-text-primary">
              {pickerYear}
            </span>
            <button
              type="button"
              aria-label="Next year"
              onClick={() => setPickerYear((year) => year + 1)}
              className={cn(navButtonClass, "size-8")}
            >
              <ArrowRight01 className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2" onPointerLeave={() => setHovered(null)}>
            {monthNames.map((label, month) => {
              const index = monthIndex(pickerYear, month);
              const isStart = index === previewIndex;
              const inRange =
                index > previewIndex && index < previewIndex + count;
              const isSelected = index === startIndex;

              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => select(month)}
                  onPointerEnter={() => setHovered(index)}
                  onFocus={() => setHovered(index)}
                  onBlur={() => setHovered(null)}
                  className={cn(
                    "h-9 rounded-lg font-work text-sm font-medium",
                    isStart
                      ? "bg-brand-900 text-white"
                      : inRange
                        ? "bg-interactive-secondary-default text-text-primary"
                        : "text-text-primary hover:bg-interactive-secondary-hover",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <p className="font-work text-xs text-text-secondary">
            Showing {formatRange(previewStart, count)}
          </p>
        </div>
      ) : null}
    </div>
  );
}


const sessionStatus = {
  PRESENT: { label: "Attended", dot: "bg-brand-500", text: "text-text-success" },
  ABSENT: {
    label: "Absent",
    dot: engagementCell.missed,
    text: "text-text-error",
  },
} as const;

const activityText = {
  DUE: "text-text-info",
  SUBMITTED: "text-text-success",
  MISSED: "text-text-error",
  REVIEWED: "text-text-success",
} as const;

/* The card a day shows on hover: its live classes, then any assignment
   that was due, handed in, missed or reviewed that day. */
function DaySummary({ date, day }: { date: Date; day: EngagementDay }) {
  const { sessions } = day;
  const { activities } = day.assignments;
  const level = dayEngagement(day);

  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="text-xs font-medium text-text-primary">
          {/* The design drops the comma after the weekday: "Mon Oct 12, 2026". */}
          {date.toLocaleDateString("en-US", { weekday: "short" })}{" "}
          {date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </p>
        <p className="flex items-center gap-1.5 font-work text-[13px]/[18px] text-text-secondary">
          <span className={cn("size-2.5 rounded-sm", engagementCell[level])} />
          {engagementLevelLabels[level]}
        </p>
      </div>
      {sessions.length > 0 && (
        <p className="-mb-1 font-work text-[13px]/[18px] text-text-secondary">
          {sessions.length === 1 ? "Live class" : `${sessions.length} live classes`}
        </p>
      )}
      {sessions.length > 0 && (
        <ul className="flex flex-col gap-3">
          {sessions.map((session) => {
            const status = sessionStatus[session.status];
            return (
              <li key={session.sessionId} className="flex items-start gap-2">
                <span className="flex px-0.5 py-[3px]">
                  <span className={cn("size-2.5 rounded-full", status.dot)} />
                </span>
                <div className="flex min-w-0 flex-col gap-1 font-work text-xs">
                  <p className="truncate font-medium text-text-primary">
                    {session.title}
                  </p>
                  <p className="text-text-secondary">
                    {formatSessionTime(session.scheduledStartAt)}
                  </p>
                  <BrandBadge className={cn("w-fit", status.text)}>
                    {status.label}
                  </BrandBadge>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {activities.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="font-work text-[13px]/[18px] text-text-secondary">
            Assignments
          </p>
          <ul className="flex flex-col gap-2">
            {activities.map((activity) => (
              <li
                key={`${activity.assignmentId}-${activity.kind}`}
                className="flex min-w-0 flex-col gap-1 font-work text-xs"
              >
                <p className="truncate font-medium text-text-primary">
                  {activity.title}
                </p>
                <BrandBadge className={cn("w-fit", activityText[activity.kind])}>
                  {activityLabels[activity.kind]}
                  {activity.kind === "REVIEWED" &&
                    activity.score != null &&
                    activity.maxScore != null &&
                    ` · ${activity.score}/${activity.maxScore}`}
                </BrandBadge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
