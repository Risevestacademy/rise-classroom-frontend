"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { AlertCircle } from "@/assets/icons";
import {
  atRiskThreshold,
  engagementQueries,
  engagementRate,
  formatRate,
} from "@/lib/engagement";

/* A warning on the student's dashboard when their engagement this month is
   under the at-risk threshold. It shows nothing otherwise, including while
   it loads or if it can't load. */
export function StudentEngagementAlert() {
  const engagement = useQuery(engagementQueries.me());
  const summary = engagement.data?.summary;
  const rate = summary ? engagementRate(summary) : null;

  if (!summary || rate == null || rate >= atRiskThreshold) return null;

  const settled = summary.assignmentsSubmitted + summary.assignmentsMissed;
  const parts = [
    summary.totalSessions > 0 &&
      `attended ${summary.sessionsPresent} of ${summary.totalSessions} live ${
        summary.totalSessions === 1 ? "class" : "classes"
      }`,
    settled > 0 &&
      `submitted ${summary.assignmentsSubmitted} of ${settled} ${
        settled === 1 ? "assignment" : "assignments"
      }`,
  ].filter(Boolean);

  return (
    <section
      role="status"
      className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-error-badge text-icon-error">
          <AlertCircle className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-neutral-800">
            Your engagement is at {formatRate(rate)} this month
          </p>
          <p className="mt-0.5 text-xs text-neutral-600">
            You&apos;ve {parts.join(" and ")}. Join your next live class and
            hand in your assignments to get back above {atRiskThreshold}%.
          </p>
        </div>
      </div>
      <Link
        href="/student/assignments"
        className="shrink-0 self-start rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50 sm:self-center"
      >
        View assignments
      </Link>
    </section>
  );
}
