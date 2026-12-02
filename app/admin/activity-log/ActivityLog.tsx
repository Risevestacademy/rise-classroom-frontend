"use client";

import * as React from "react";
import { History } from "lucide-react";

import { PersonAvatar } from "@/components/PersonAvatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  activityCategories,
  activityLogMock,
  activityTime,
  groupActivityByDay,
  type ActivityLogEntry,
} from "@/lib/activity-log";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { useTabParam } from "@/lib/use-tab-param";
import { cn } from "@/lib/utils";

const tabs = [
  { value: "all", label: "All" },
  ...activityCategories.map((category) => ({
    value: category.value,
    label: category.tab,
  })),
] as const;

const badgeLabels = Object.fromEntries(
  activityCategories.map((category) => [category.value, category.label]),
);

export function ActivityLog() {
  const [tab, setTab] = useTabParam(tabs);
  // Null while rendering on the server, so the day labels use the reader's clock.
  const now = useCurrentMinute();

  const days = React.useMemo(() => {
    if (now === null) return null;
    const entries = activityLogMock(now).filter(
      (entry) => tab === "all" || entry.category === tab,
    );
    return groupActivityByDay(entries, new Date(now));
  }, [now, tab]);

  return (
    <main className="flex min-w-0 flex-1 flex-col px-4 pt-6 pb-10 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-semibold text-text-primary">Activity log</h1>
      <p className="mt-1 text-sm text-text-secondary">
        A record of key actions and changes across your academy
      </p>

      <Tabs value={tab} onValueChange={(value) => setTab(value as typeof tab)} className="mt-6">
        <TabsList
          variant="pill"
          aria-label="Filter activity"
          className="max-w-full justify-start gap-3 overflow-x-auto bg-surface-subtle shadow-[0_1px_3px_rgb(0_0_0/0.15)]"
        >
          {tabs.map((item) => (
            <TabsTrigger
              key={item.value}
              value={item.value}
              className="h-8 flex-none px-3! py-0! data-active:border-border-default data-active:bg-surface-default! data-active:shadow-none!"
            >
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-10 flex max-w-[575px] flex-col gap-8">
        {days === null ? (
          <ActivityLogSkeleton />
        ) : days.length === 0 ? (
          <EmptyState
            icon={History}
            tone="brand"
            title="No activity yet"
            description="Actions in this area will show up here."
          />
        ) : (
          days.map((day) => (
            <section key={day.label} className="flex flex-col gap-[23px]">
              <h2 className="text-sm font-medium text-text-primary">{day.label}</h2>
              <ol className="flex flex-col gap-8 pl-[46px]">
                {day.entries.map((entry) => (
                  <ActivityRow key={entry.id} entry={entry} />
                ))}
              </ol>
            </section>
          ))
        )}
      </div>
    </main>
  );
}

function ActivityRow({ entry }: { entry: ActivityLogEntry }) {
  return (
    <li
      className={cn(
        "relative flex flex-col gap-3",
        // The line runs from under the day label to the last row's dot.
        "before:absolute before:-top-8 before:bottom-0 before:-left-[25px] before:w-0.5 before:bg-border-default",
        "first:before:-top-[15px] last:before:bottom-[calc(100%-16px)]",
      )}
    >
      <span className="absolute top-[11px] -left-[29px] size-2.5 rounded-full bg-border-default" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <PersonAvatar
            name={entry.actor.name}
            src={entry.actor.avatarUrl}
            colorKey={entry.actor.id}
            size={32}
          />
          <p className="text-sm font-medium tracking-[-0.01em] text-text-primary">
            {entry.actor.name}{" "}
            <span className="text-text-secondary">{entry.action}</span>
            {entry.target && ` ${entry.target}`}
          </p>
        </div>
        <Badge size="lg" className="rounded-lg">
          {badgeLabels[entry.category]}
        </Badge>
        <time dateTime={entry.at} className="text-xs font-medium text-text-secondary">
          {activityTime(entry.at)}
        </time>
      </div>
      {entry.note && (
        <blockquote className="flex max-w-[528px] gap-4 rounded-xl bg-surface-default px-4 py-3 shadow-[0_0_3px_rgb(0_0_0/0.25)]">
          <span aria-hidden className="my-0.5 w-0.5 shrink-0 bg-brand-900" />
          <p className="text-sm text-text-secondary">{entry.note}</p>
        </blockquote>
      )}
    </li>
  );
}

function ActivityLogSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-5 w-40" />
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 pl-[46px]">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-5 w-72" />
        </div>
      ))}
    </div>
  );
}
