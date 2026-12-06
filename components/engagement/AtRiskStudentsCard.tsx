"use client";

import Link from "next/link";

import { AlertCircle } from "@/assets/icons";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  atRiskThreshold,
  formatRate,
  type AtRiskStudent,
} from "@/lib/engagement";
import { cn } from "@/lib/utils";

/* Students listed before "and N more". */
const visibleStudents = 5;

/* A small list of the students whose engagement this month is under the
   at-risk threshold, each linking to their profile. */
export function AtRiskStudentsCard({
  students,
  loading,
  error,
  studentHref,
  className,
}: {
  students: AtRiskStudent[];
  loading: boolean;
  error?: Error | null;
  studentHref: (userId: string) => string;
  className?: string;
}) {
  const shown = students.slice(0, visibleStudents);
  const hidden = students.length - shown.length;

  return (
    <section
      aria-labelledby="at-risk-title"
      className={cn(
        "flex flex-col gap-4 rounded-xl bg-surface-default p-5 shadow-[0_1px_3px_rgb(0_0_0/0.15)]",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-error-badge text-icon-error">
          <AlertCircle className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 id="at-risk-title" className="text-base font-semibold text-text-primary">
            Students at risk
            {!loading && !error && students.length > 0 && (
              <span className="ml-2 rounded-full bg-surface-error-badge px-2 py-0.5 text-xs font-medium text-text-error">
                {students.length}
              </span>
            )}
          </h2>
          <p className="font-work text-xs text-text-secondary">
            Under {atRiskThreshold}% engagement this month, from live classes
            attended and assignments submitted
          </p>
        </div>
      </div>

      {loading ? (
        <ul className="flex flex-col gap-3">
          {[0, 1, 2].map((row) => (
            <li key={row} className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-5 w-10 rounded-full" />
            </li>
          ))}
        </ul>
      ) : error ? (
        <p role="alert" className="font-work text-sm text-text-error">
          Couldn&apos;t load engagement: {error.message}
        </p>
      ) : students.length === 0 ? (
        <p className="font-work text-sm text-text-secondary">
          No students are at risk right now.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border-default">
          {shown.map(({ student, summary, rate }) => {
            const settled = summary.assignmentsSubmitted + summary.assignmentsMissed;
            return (
              <li key={student.userId}>
                <Link
                  href={studentHref(student.userId)}
                  className="flex items-center gap-3 py-2.5 hover:bg-surface-background"
                >
                  <PersonAvatar name={student.name} colorKey={student.userId} size={32} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium text-text-primary">
                      {student.name}
                    </span>
                    <span className="truncate font-work text-xs text-text-secondary">
                      {summary.sessionsPresent}/{summary.totalSessions} classes
                      {settled > 0 &&
                        ` · ${summary.assignmentsSubmitted}/${settled} assignments`}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-surface-error-badge px-2 py-0.5 text-xs font-semibold text-text-error">
                    {formatRate(rate)}
                  </span>
                </Link>
              </li>
            );
          })}
          {hidden > 0 && (
            <li className="pt-2.5 font-work text-xs text-text-secondary">
              and {hidden} more
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
