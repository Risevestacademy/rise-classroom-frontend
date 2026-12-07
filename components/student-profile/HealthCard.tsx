"use client";

import { useQuery } from "@tanstack/react-query";

import { HealthGauge } from "@/components/cohorts/CohortOverview";
import { Card, CardHeader } from "@/components/student-profile/shared";
import { Skeleton } from "@/components/ui/skeleton";
import { minimumSessions, trackHealth } from "@/lib/admin-engagement";
import { engagementQuery } from "@/lib/engagement";

const classes = (count: number) => `${count} ${count === 1 ? "class" : "classes"}`;
const rate = (value: number | null) => (value === null ? "--" : `${Math.round(value)}%`);

/**
 * How the student is doing since their cohort started: the same score and
 * status the cohort's Students tab uses, and the two halves behind it.
 */
export function HealthCard({ studentId }: { studentId: string }) {
  const engagement = useQuery(engagementQuery({ kind: "student", studentId }, "all"));
  const data = engagement.data;
  const health = data ? trackHealth(data.scope.trackId, [data])[0] : null;

  return (
    <Card>
      <CardHeader
        title="Health"
        subtitle={data ? `${data.scope.trackName} · since the cohort started` : "Since the cohort started"}
      />
      {engagement.isPending ? (
        <Skeleton className="h-[150px] w-full rounded-lg" />
      ) : engagement.isError || !health ? (
        <p className="font-work text-sm text-text-error">
          Couldn&apos;t load this student&apos;s health.
        </p>
      ) : (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          <HealthGauge score={health.score} label={{ onTrack: "On track" }} />
          <dl className="flex w-full min-w-0 flex-col gap-4 font-work text-sm">
            <div className="flex flex-col gap-1">
              <dt className="font-medium text-text-secondary">Attendance</dt>
              <dd className="text-text-primary">
                {rate(health.attendance.rate)} ·{" "}
                {health.attendance.attended} of {classes(health.attendance.held)} attended
              </dd>
              {health.attendance.held < minimumSessions && (
                <dd className="text-[13px]/[18px] text-text-muted">
                  Counts toward the score once {minimumSessions} classes have been held.
                </dd>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <dt className="font-medium text-text-secondary">Assignments</dt>
              <dd className="text-text-primary">
                {rate(health.assignments.rate)} · {health.assignments.submitted} handed in,{" "}
                {health.assignments.missed} missed
              </dd>
            </div>
          </dl>
        </div>
      )}
    </Card>
  );
}
