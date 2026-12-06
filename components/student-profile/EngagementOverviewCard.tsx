"use client";

import * as React from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { cn } from "@/lib/utils";
import {
  addMonths,
  currentMonth,
  dayEngagement,
  engagementLevelLabels,
  engagementLevels,
  engagementQuery,
  engagementRate,
  formatRate,
  monthLabel,
  monthParam,
  type EngagementSource,
} from "@/lib/engagement";
import {
  Card,
  CardHeader,
  CardSelect,
  EngagementGrid,
  engagementCell,
} from "./shared";
import { EngagementCardSkeleton } from "./skeletons";

/* How many months back the month picker reaches. */
const monthChoices = 6;

/* One month of a student's engagement at a glance, for the Overview tab of a
   student profile: each day's engagement, then how it splits between live
   classes and assignments. */
export function EngagementOverviewCard({ source }: { source: EngagementSource }) {
  const options = React.useMemo(() => {
    const now = currentMonth();
    return Array.from({ length: monthChoices }, (_, index) => {
      const month = addMonths(now, -index);
      return { value: monthParam(month), label: monthLabel(month, "short"), month };
    });
  }, []);
  const [value, setValue] = React.useState(options[0].value);
  const selected = options.find((option) => option.value === value) ?? options[0];
  /* The last month stays up, dimmed, while the chosen one loads. */
  const engagement = useQuery({
    ...engagementQuery(source, value),
    placeholderData: keepPreviousData,
  });

  if (engagement.isPending && engagement.fetchStatus !== "idle") {
    return <EngagementCardSkeleton />;
  }

  const { year, month } = selected.month;
  const byDay = new Map(
    (engagement.data?.days ?? []).map((day) => [day.dayOfMonth, day]),
  );
  const dayCount = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: dayCount }, (_, index) => {
    const day = byDay.get(index + 1);
    return day ? dayEngagement(day) : "none";
  });
  const summary = engagement.data?.summary;
  const settled = summary ? summary.assignmentsSubmitted + summary.assignmentsMissed : 0;
  const statItems = [
    {
      value: summary ? formatRate(engagementRate(summary)) : "--",
      label: "Engagement",
    },
    {
      value: summary ? `${summary.sessionsPresent}/${summary.totalSessions}` : "--",
      label: "Classes attended",
    },
    {
      value: summary ? `${summary.assignmentsSubmitted}/${settled}` : "--",
      label: "Assignments submitted",
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Engagement"
        subtitle="Live classes attended and assignments handed in"
        action={
          <CardSelect
            label="Month"
            value={value}
            options={options}
            onChange={setValue}
          />
        }
      />

      {engagement.isError ? (
        <p role="alert" className="font-work text-sm text-text-error">
          Couldn&apos;t load engagement: {engagement.error.message}
        </p>
      ) : (
        <div
          className={cn(
            "flex items-end justify-between gap-6",
            engagement.isPlaceholderData && "opacity-60",
          )}
        >
          <EngagementGrid
            size="small"
            monthLabel={selected.label}
            leadingBlanks={new Date(year, month, 1).getDay()}
            days={days}
          />

          <ul className="flex w-[104px] shrink-0 flex-col gap-2">
            {engagementLevels.map((level) => (
              <li
                key={level}
                className="flex items-center gap-2 font-work text-xs font-medium text-text-secondary"
              >
                <span className={cn("size-4 shrink-0 rounded-sm", engagementCell[level])} />
                {engagementLevelLabels[level]}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-3 rounded-lg border border-border-default p-3">
        {statItems.map((stat) => (
          <p
            key={stat.label}
            className="border-r border-border-default p-2.5 text-center text-sm font-medium text-text-primary last:border-r-0"
          >
            {stat.value}
            <br />
            {stat.label}
          </p>
        ))}
      </div>
    </Card>
  );
}
