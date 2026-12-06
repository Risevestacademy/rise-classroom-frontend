"use client";

import Link from "next/link";
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  addMonths,
  cohortTrackTrend,
  currentMonth,
  engagementQueries,
  engagementRate,
  formatRate,
  monthLabel,
  monthParam,
  sessionRate,
  summarizeCohortTrack,
  type CohortTrackEngagement,
} from "@/lib/engagement";
import { instructorQueries, type InstructorTrack } from "@/lib/instructor";
import { cn } from "@/lib/utils";

/* How many months back the period picker reaches. */
const periodChoices = 12;

type Option = { value: string; label: string };

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  required = false,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-neutral-800">
      <span>
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </span>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 rounded-lg border border-neutral-200/90 bg-white px-3.5 text-sm font-normal text-neutral-800 shadow-2xs outline-none transition-colors focus:border-neutral-400 disabled:bg-neutral-50 disabled:text-neutral-400"
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function trackLabel(track: InstructorTrack) {
  return track.cohort ? `${track.track.name} · ${track.cohort.name}` : track.track.name;
}

function formatShortDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/* "+5 vs previous month"; null when there's nothing to compare with. */
function changeNote(current: number | null, previous: number | null, unit = "") {
  if (current == null || previous == null) return null;
  const change = Math.round(current - previous);
  return {
    text: `${change > 0 ? "↑ +" : change < 0 ? "↓ " : ""}${change}${unit} vs previous month`,
    change,
  };
}

/* A track's engagement for a month, across every enrolled student: live
   class attendance and assignment submission, from their monthly
   engagement. */
export default function AttendanceReportPage() {
  const tracksQuery = useQuery(instructorQueries.myTracks());
  const tracks = React.useMemo(() => tracksQuery.data ?? [], [tracksQuery.data]);
  const periods = React.useMemo(() => {
    const now = currentMonth();
    return Array.from({ length: periodChoices }, (_, index) => {
      const month = addMonths(now, -index);
      return { value: monthParam(month), label: monthLabel(month), month };
    });
  }, []);

  const [trackId, setTrackId] = React.useState("");
  const [period, setPeriod] = React.useState(periods[0].value);
  const [applied, setApplied] = React.useState<{ trackId: string; period: string } | null>(null);

  const appliedTrack = tracks.find((track) => track.id === applied?.trackId);
  const appliedPeriod = periods.find((option) => option.value === applied?.period);
  const scope = {
    cohortId: appliedTrack?.cohortId ?? "",
    trackId: appliedTrack?.trackId ?? "",
  };
  const engagement = useQuery(
    engagementQueries.cohortTrack({ ...scope, month: applied?.period }),
  );
  /* The month before, for the "vs previous month" notes. */
  const previous = useQuery(
    engagementQueries.cohortTrack({
      ...scope,
      month: appliedPeriod ? monthParam(addMonths(appliedPeriod.month, -1)) : undefined,
    }),
  );

  const trackOptions = tracks.map((track) => ({
    value: track.id,
    label: trackLabel(track),
  }));
  const periodOptions = periods.map(({ value, label }) => ({ value, label }));
  const canApply = Boolean(trackId && period);
  const isDirty = applied?.trackId !== trackId || applied?.period !== period;

  const handleApply = () => {
    if (canApply) setApplied({ trackId, period });
  };

  const cohort = appliedTrack?.cohort;
  const subtitle = appliedTrack
    ? [
        appliedTrack.track.name,
        cohort?.name,
        cohort && `${formatShortDate(cohort.startDate)} – ${formatShortDate(cohort.endDate)}`,
      ]
        .filter(Boolean)
        .join(" · ")
    : "Live class attendance and assignment submission for a track, a month at a time";

  return (
    <>
      <InstructorNavbar
        breadcrumb={[
          "Insights",
          { label: "Reports", href: "/instructor/reports" },
          "Attendance report",
        ]}
      />
      <main className="min-h-[calc(100vh-4rem)] bg-neutral-50/70 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                Attendance report
              </h1>
              <p className="mt-1 text-xs text-neutral-500">{subtitle}</p>
            </div>
            {applied && (
              <Link
                href="/instructor/reports/generate"
                className="flex h-10 items-center gap-1.5 rounded-lg bg-[#111528] px-4 text-xs font-medium text-white shadow-xs hover:bg-[#1a203c]"
              >
                <Plus className="size-4" />
                Generate report
              </Link>
            )}
          </div>

          {!applied ? (
            <section className="max-w-3xl space-y-6 pt-2">
              <div className="space-y-5">
                <SelectField
                  label="Track"
                  required
                  placeholder={
                    tracksQuery.isPending
                      ? "Loading tracks…"
                      : tracks.length === 0
                        ? "You aren't assigned to a track"
                        : "Select track"
                  }
                  disabled={tracksQuery.isPending || tracks.length === 0}
                  value={trackId}
                  onChange={setTrackId}
                  options={trackOptions}
                />
                {tracksQuery.isError && (
                  <p role="alert" className="text-xs text-red-600">
                    Couldn&apos;t load your tracks: {tracksQuery.error.message}
                  </p>
                )}
                <SelectField
                  label="Period"
                  required
                  value={period}
                  onChange={setPeriod}
                  options={periodOptions}
                />
              </div>
              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  disabled={!canApply}
                  onClick={handleApply}
                  className="h-10 rounded-lg bg-[#7b83eb] px-5 text-xs font-medium text-white shadow-none hover:bg-[#6871e2] disabled:bg-[#c5c9f7] disabled:text-white disabled:opacity-100"
                >
                  Apply filters
                </Button>
              </div>
            </section>
          ) : (
            <>
              {/* Applied Filter Bar */}
              <section className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs">
                <div className="grid gap-4 md:grid-cols-2">
                  <SelectField
                    label="Track"
                    required
                    value={trackId}
                    onChange={setTrackId}
                    options={trackOptions}
                  />
                  <SelectField
                    label="Period"
                    required
                    value={period}
                    onChange={setPeriod}
                    options={periodOptions}
                  />
                </div>
                <div className="mt-4 flex justify-end">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!canApply || !isDirty}
                    onClick={handleApply}
                    className="h-9 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50"
                  >
                    Apply filters
                  </Button>
                </div>
              </section>

              {engagement.isPending ? (
                <ReportSkeleton />
              ) : engagement.isError ? (
                <section className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs">
                  <p role="alert" className="text-sm text-red-600">
                    Couldn&apos;t load attendance: {engagement.error.message}
                  </p>
                </section>
              ) : (
                <Report
                  engagement={engagement.data}
                  previous={previous.data}
                  periodLabel={appliedPeriod?.label ?? ""}
                />
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}

function Report({
  engagement,
  previous,
  periodLabel,
}: {
  engagement: CohortTrackEngagement;
  previous?: CohortTrackEngagement;
  periodLabel: string;
}) {
  const summary = summarizeCohortTrack(engagement);
  const before = previous ? summarizeCohortTrack(previous) : undefined;
  const trend = cohortTrackTrend(engagement);
  /* Engagement is attendance and assignment submission together, so the
     report leads with the whole and then shows each half. */
  const metrics = [
    {
      value: formatRate(summary.engagementRate),
      label: "Engagement rate",
      note: changeNote(summary.engagementRate, before?.engagementRate ?? null, "%"),
      higherIsBetter: true,
    },
    {
      value: formatRate(summary.rate),
      label: "Attendance rate",
      note: changeNote(summary.rate, before?.rate ?? null, "%"),
      higherIsBetter: true,
    },
    {
      value: formatRate(summary.submissionRate),
      label: "Submission rate",
      note: changeNote(summary.submissionRate, before?.submissionRate ?? null, "%"),
      higherIsBetter: true,
    },
    {
      value: String(summary.absentStudents),
      label: "Students who missed a session",
      note: changeNote(summary.absentStudents, before?.absentStudents ?? null),
      higherIsBetter: false,
    },
  ];

  return (
    <>
      {/* Summary Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs"
          >
            <p className="text-2xl font-semibold tracking-tight text-neutral-900">
              {metric.value}
            </p>
            <p className="mt-1 text-xs text-neutral-500">{metric.label}</p>
            {metric.note && (
              <p
                className={cn(
                  "mt-2 text-xs font-medium",
                  metric.note.change !== 0 &&
                    metric.note.change > 0 === metric.higherIsBetter
                    ? "text-emerald-600"
                    : "text-neutral-600",
                )}
              >
                {metric.note.text}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Attendance Trend Chart */}
      <section className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs sm:p-6">
        <h2 className="text-base font-semibold text-neutral-900">
          Attendance trend
        </h2>
        <p className="mt-0.5 text-xs text-neutral-500">
          Share of students present on each class day in {periodLabel}
        </p>

        {trend.length === 0 ? (
          <p className="mt-6 text-sm text-neutral-500">
            No live classes were held in {periodLabel}.
          </p>
        ) : (
          <>
            <div className="mt-6 h-[320px] min-h-[320px] w-full min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                minHeight={320}
              >
                <AreaChart
                  data={trend}
                  margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                >
                  <CartesianGrid
                    stroke="#e5e7eb"
                    strokeDasharray="0"
                    vertical={true}
                    horizontal={true}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    axisLine={{ stroke: "#e5e7eb" }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tickFormatter={(value: number) => `${value}%`}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    axisLine={{ stroke: "#e5e7eb" }}
                    tickLine={false}
                    label={{
                      value: "Attendance percentage",
                      angle: -90,
                      position: "insideLeft",
                      offset: 2,
                      style: {
                        fontSize: 11,
                        fill: "#6b7280",
                        textAnchor: "middle",
                      },
                    }}
                  />
                  <Tooltip formatter={(value) => [`${value}%`, "Attendance"]} />
                  <Area
                    type="linear"
                    dataKey="rate"
                    stroke="#4f59c7"
                    strokeWidth={2}
                    fill="#cfd4fc"
                    fillOpacity={0.75}
                    dot={{ r: 3, fill: "#4f59c7", strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: "#4f59c7" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <p className="mt-2 text-center text-xs text-neutral-500">
              Live session dates
            </p>
          </>
        )}
      </section>

      <StudentsTable engagement={engagement} />
    </>
  );
}

/* Each student's month: their engagement, then the classes attended and
   assignments handed in behind it. */
function StudentsTable({ engagement }: { engagement: CohortTrackEngagement }) {
  const students = [...engagement.students].sort((a, b) =>
    a.student.name.localeCompare(b.student.name),
  );

  return (
    <section className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs sm:p-6">
      <h2 className="text-base font-semibold text-neutral-900">Students</h2>
      <p className="mt-0.5 text-xs text-neutral-500">
        {students.length} enrolled {students.length === 1 ? "student" : "students"}
      </p>

      {students.length === 0 ? (
        <p className="mt-6 text-sm text-neutral-500">
          No students are enrolled in this track yet.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                <th className="py-2 pr-4 font-medium">Student</th>
                <th className="py-2 pr-4 font-medium">Engagement</th>
                <th className="py-2 pr-4 font-medium">Sessions attended</th>
                <th className="py-2 pr-4 font-medium">Attendance</th>
                <th className="py-2 pr-4 font-medium">Assignments submitted</th>
                <th className="py-2 font-medium">Assignments missed</th>
              </tr>
            </thead>
            <tbody>
              {students.map(({ student, summary }) => (
                <tr
                  key={student.studentProfileId}
                  className="border-b border-neutral-100 last:border-b-0"
                >
                  <td className="py-3 pr-4">
                    <Link
                      href={`/instructor/students/${student.userId}`}
                      className="font-medium text-neutral-900 hover:underline"
                    >
                      {student.name}
                    </Link>
                    <p className="text-xs text-neutral-500">{student.email}</p>
                  </td>
                  <td className="py-3 pr-4 font-medium text-neutral-900">
                    {formatRate(engagementRate(summary))}
                  </td>
                  <td className="py-3 pr-4 text-neutral-700">
                    {summary.sessionsPresent}/{summary.totalSessions}
                  </td>
                  <td className="py-3 pr-4 text-neutral-700">
                    {formatRate(sessionRate(summary))}
                  </td>
                  <td className="py-3 pr-4 text-neutral-700">
                    {summary.assignmentsSubmitted}
                  </td>
                  <td className="py-3 text-neutral-700">
                    {summary.assignmentsMissed}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ReportSkeleton() {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="flex flex-col gap-2 rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs"
          >
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-4 w-28" />
          </div>
        ))}
      </div>
      <section className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs sm:p-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-6 h-[320px] w-full rounded-lg" />
      </section>
    </>
  );
}
