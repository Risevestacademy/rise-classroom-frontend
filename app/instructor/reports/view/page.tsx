"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowLeft, Send } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  analyticsNumber,
  analyticsRowNumber,
  analyticsRows,
  analyticsValue,
  formatReportDate,
} from "@/lib/report-analytics";
import {
  getReportById,
  getReportDownload,
  getSharedReport,
  instructorKeys,
  instructorQueries,
  regenerateReport,
  sendReport,
} from "@/lib/instructor";
import { cn } from "@/lib/utils";

function ReportDetailSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading report"
      className="mx-auto max-w-6xl space-y-6"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56 rounded-lg" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-10 w-36 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs"
          >
            <Skeleton className="h-8 w-20" />
            <Skeleton className="mt-2 h-3.5 w-28" />
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs sm:p-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-1.5 h-3.5 w-52" />
        <Skeleton className="mt-6 h-[320px] w-full rounded-xl" />
      </section>

      <Skeleton className="h-10 w-36 rounded-lg" />
      <span className="sr-only">Loading report…</span>
    </div>
  );
}

function ReportDetailContent() {
  const searchParams = useSearchParams();
  const reportId = searchParams.get("id") ?? "";
  const shareToken = searchParams.get("shareToken") ?? "";

  const query = useQuery({
    queryKey: shareToken
      ? [...instructorKeys.reportDetail("shared"), shareToken]
      : instructorKeys.reportDetail(reportId),
    queryFn: () =>
      shareToken ? getSharedReport(shareToken) : getReportById(reportId),
    enabled: Boolean(reportId || shareToken),
    refetchInterval: (current) =>
      current.state.data?.status === "PROCESSING" ? 5_000 : false,
  });

  const report = query.data;
  const isReady = report?.status === "READY";
  const showAssessment =
    report?.type === "ASSESSMENT" || report?.type === "COMBINED";
  const showAttendance =
    report?.type === "ATTENDANCE" || report?.type === "COMBINED";

  const sharedFilterParams = {
    cohortId: report?.cohortId ?? "",
    trackId: report?.trackId ?? "",
    ...(report?.fromDate ? { fromDate: report.fromDate } : {}),
    ...(report?.toDate ? { toDate: report.toDate } : {}),
  };

  const assessmentQuery = useQuery({
    ...instructorQueries.assessmentAnalytics({
      ...sharedFilterParams,
      ...(report?.assignmentId ? { assignmentId: report.assignmentId } : {}),
    }),
    enabled: Boolean(
      isReady && showAssessment && report?.cohortId && report?.trackId,
    ),
  });

  const attendanceQuery = useQuery({
    ...instructorQueries.attendanceAnalytics(sharedFilterParams),
    enabled: Boolean(
      isReady && showAttendance && report?.cohortId && report?.trackId,
    ),
  });

  const downloadMutation = useMutation({
    mutationFn: getReportDownload,
    onSuccess: (download) => {
      const url = download.signedUrl ?? download.downloadUrl ?? download.url;
      if (!url) throw new Error("The API did not return a download URL.");
      window.location.assign(url);
    },
  });

  const shareMutation = useMutation({
    mutationFn: sendReport,
    onSuccess: async (share) => {
      const url =
        share.shareUrl ??
        share.url ??
        new URL(
          `/instructor/reports/view?shareToken=${encodeURIComponent(share.shareToken)}`,
          window.location.origin,
        ).toString();
      await navigator.clipboard.writeText(url);
    },
  });

  const retryMutation = useMutation({
    mutationFn: regenerateReport,
    onSuccess: () => void query.refetch(),
  });

  // Assessment metrics & chart data
  const assessmentData = assessmentQuery.data;
  const averageScore = analyticsNumber(
    assessmentData,
    "averageScore",
    "avgScore",
    "meanScore",
  );
  const passRate = analyticsNumber(assessmentData, "passRate", "passingRate");
  const submissions = analyticsNumber(
    assessmentData,
    "submissions",
    "totalSubmissions",
    "submissionCount",
  );
  const scoreDistribution = analyticsRows(
    assessmentData,
    "scoreDistribution",
    "distribution",
    "buckets",
    "ranges",
  ).map((row) => ({
    range: String(
      analyticsValue(row, "range", "label", "bucket", "scoreRange") ?? "—",
    ),
    students:
      analyticsRowNumber(row, "students", "count", "studentCount", "value") ??
      0,
  }));

  // Attendance metrics & chart data
  const attendanceData = attendanceQuery.data;
  const attendanceRate = analyticsNumber(
    attendanceData,
    "averageAttendanceRate",
    "attendanceRate",
    "rate",
  );
  const attendedSessions = analyticsNumber(
    attendanceData,
    "attendedSessions",
    "sessionsAttended",
    "presentCount",
    "attended",
  );
  const totalSessions = analyticsNumber(
    attendanceData,
    "totalSessions",
    "totalMeetings",
    "sessionsCount",
    "sessionsHeld",
  );
  const absentStudents = analyticsNumber(
    attendanceData,
    "absentStudents",
    "absentCount",
    "absences",
    "absentStudentCount",
  );
  const attendance = analyticsRows(
    attendanceData,
    "attendanceTrend",
    "attendance",
    "trend",
    "meetings",
    "sessions",
    "daily",
  ).map((row) => {
    const rawDate = analyticsValue(
      row,
      "date",
      "meetingDate",
      "sessionDate",
      "startsAt",
      "scheduledStartAt",
      "createdAt",
    );
    const formattedDate =
      typeof rawDate === "string"
        ? (formatReportDate(rawDate) ?? rawDate)
        : "—";
    const presentCount = analyticsRowNumber(
      row,
      "presentCount",
      "attendedCount",
      "present",
    );
    const totalCount = analyticsRowNumber(
      row,
      "totalCount",
      "participantCount",
      "total",
    );
    const rate =
      analyticsRowNumber(
        row,
        "rate",
        "attendanceRate",
        "attendancePercentage",
        "percentage",
      ) ??
      (presentCount !== null && totalCount
        ? (presentCount / totalCount) * 100
        : 0);
    return {
      date: formattedDate,
      rate,
    };
  });

  const typeLabel = report?.type.toLowerCase() ?? "report";
  const from = formatReportDate(report?.fromDate);
  const to = formatReportDate(report?.toDate);
  const reportTitle =
    report?.name ??
    report?.title ??
    `${report?.track?.name ? `${report.track.name} · ` : ""}${
      report?.type === "ASSESSMENT"
        ? "Assessment report"
        : report?.type === "ATTENDANCE"
          ? "Attendance report"
          : report?.type === "COMBINED"
            ? "Combined report"
            : "Report"
    }`;

  return (
    <>
      <InstructorNavbar
        breadcrumb={[
          "Insights",
          { label: "Reports", href: "/instructor/reports" },
          "View report",
        ]}
      />
      <main className="min-h-[calc(100vh-4rem)] bg-neutral-50/70 px-4 py-6 sm:px-8 sm:py-8">
        {query.isLoading ? (
          <ReportDetailSkeleton />
        ) : (
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                  {reportTitle}
                </h1>
                <p className="mt-1 text-xs capitalize text-neutral-500">
                  {typeLabel} report
                  {report?.cohort?.name ? ` · ${report.cohort.name}` : ""}
                  {from || to ? ` · ${from ?? "Start"} – ${to ?? "Today"}` : ""}
                  {report?.createdAt
                    ? ` · Generated ${formatReportDate(report.createdAt)}`
                    : ""}
                  {report?.status ? ` · ${report.status.toLowerCase()}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!isReady || downloadMutation.isPending}
                  onClick={() => report && downloadMutation.mutate(report.id)}
                  className="h-10 gap-2 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50"
                >
                  <ArrowDownToLine className="size-3.5 text-neutral-700" />
                  Download report
                </Button>
                {isReady && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={shareMutation.isPending}
                    onClick={() => shareMutation.mutate(report.id)}
                    className="h-10 gap-2 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50"
                  >
                    <Send className="size-3.5 text-neutral-700" />
                    Share report
                  </Button>
                )}
              </div>
            </div>

            {(query.isError ||
              downloadMutation.isError ||
              shareMutation.isError ||
              retryMutation.isError) && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
              >
                {query.error instanceof Error
                  ? query.error.message
                  : downloadMutation.error instanceof Error
                    ? downloadMutation.error.message
                    : shareMutation.error instanceof Error
                      ? shareMutation.error.message
                      : retryMutation.error instanceof Error
                        ? retryMutation.error.message
                        : "Could not load this report."}
              </p>
            )}

            {!reportId && !shareToken ? (
              <section className="rounded-2xl border border-neutral-200/70 bg-white p-8 text-center text-sm text-neutral-500">
                Choose a report from history to view it.
              </section>
            ) : report && report.status === "PROCESSING" ? (
              <section className="rounded-2xl border border-neutral-200/70 bg-white p-8 text-center">
                <h2 className="font-semibold text-neutral-900">
                  Report is still processing
                </h2>
                <p className="mt-2 text-sm text-neutral-500">
                  This page will check for updates automatically.
                </p>
              </section>
            ) : report?.status === "FAILED" ? (
              <section className="rounded-2xl border border-neutral-200/70 bg-white p-8 text-center">
                <h2 className="font-semibold text-neutral-900">
                  Report generation failed
                </h2>
                <p className="mt-2 text-sm text-neutral-500">
                  {report.errorMessage ??
                    report.error ??
                    "Retry the report from report history."}
                </p>
                <Button
                  type="button"
                  className="mt-4"
                  disabled={retryMutation.isPending}
                  onClick={() => report && retryMutation.mutate(report.id)}
                >
                  {retryMutation.isPending ? "Retrying…" : "Retry report"}
                </Button>
              </section>
            ) : report && isReady ? (
              <div className="space-y-6">
                {/* Assessment Analytics Section (ASSESSMENT or COMBINED) */}
                {showAssessment && (
                  <div className="space-y-6">
                    {assessmentQuery.isLoading ? (
                      <>
                        <div className="grid gap-4 sm:grid-cols-3">
                          {Array.from({ length: 3 }, (_, i) => (
                            <div
                              key={i}
                              className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs"
                            >
                              <Skeleton className="h-8 w-20" />
                              <Skeleton className="mt-2 h-3.5 w-28" />
                            </div>
                          ))}
                        </div>
                        <section className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs sm:p-6">
                          <Skeleton className="h-5 w-40" />
                          <Skeleton className="mt-1.5 h-3.5 w-52" />
                          <Skeleton className="mt-6 h-[320px] w-full rounded-xl" />
                        </section>
                      </>
                    ) : (
                      <>
                        <div className="grid gap-4 sm:grid-cols-3">
                          {[
                            [
                              averageScore === null ? "—" : `${averageScore}%`,
                              "Average score",
                            ],
                            [
                              passRate === null ? "—" : `${passRate}%`,
                              "Pass rate",
                            ],
                            [
                              submissions === null ? "—" : String(submissions),
                              "Submissions",
                            ],
                          ].map(([value, label]) => (
                            <div
                              key={label}
                              className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs"
                            >
                              <p className="text-2xl font-semibold tracking-tight text-neutral-900">
                                {value}
                              </p>
                              <p className="mt-1 text-xs text-neutral-500">
                                {label}
                              </p>
                            </div>
                          ))}
                        </div>

                        {/* Score Distribution Chart */}
                        <section className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs sm:p-6">
                          <h2 className="text-base font-semibold text-neutral-900">
                            Score distribution
                          </h2>
                          <p className="mt-0.5 text-xs text-neutral-500">
                            Number of students per score range
                          </p>

                          <div className="mt-6 h-[320px] min-h-[320px] w-full min-w-0">
                            {scoreDistribution.length ? (
                              <ResponsiveContainer
                                width="100%"
                                height="100%"
                                minWidth={0}
                                minHeight={320}
                              >
                                <BarChart
                                  data={scoreDistribution}
                                  margin={{
                                    top: 8,
                                    right: 16,
                                    left: 8,
                                    bottom: 8,
                                  }}
                                >
                                  <CartesianGrid
                                    stroke="#e5e7eb"
                                    strokeDasharray="0"
                                    vertical={true}
                                    horizontal={true}
                                  />
                                  <XAxis
                                    dataKey="range"
                                    tick={{ fontSize: 11, fill: "#6b7280" }}
                                    axisLine={{ stroke: "#e5e7eb" }}
                                    tickLine={false}
                                  />
                                  <YAxis
                                    allowDecimals={false}
                                    tick={{ fontSize: 11, fill: "#6b7280" }}
                                    axisLine={{ stroke: "#e5e7eb" }}
                                    tickLine={false}
                                  />
                                  <Tooltip
                                    cursor={{
                                      fill: "rgba(99, 102, 241, 0.06)",
                                    }}
                                  />
                                  <Bar
                                    dataKey="students"
                                    name="Students"
                                    fill="#545dc9"
                                    radius={[2, 2, 0, 0]}
                                    maxBarSize={140}
                                  />
                                </BarChart>
                              </ResponsiveContainer>
                            ) : (
                              <div className="flex h-full items-center justify-center text-sm text-neutral-500">
                                No score distribution is available for this
                                report.
                              </div>
                            )}
                          </div>

                          <p className="mt-2 text-center text-xs text-neutral-500">
                            Score ranges
                          </p>
                        </section>
                      </>
                    )}
                  </div>
                )}

                {/* Attendance Analytics Section (ATTENDANCE or COMBINED) */}
                {showAttendance && (
                  <div className="space-y-6">
                    {attendanceQuery.isLoading ? (
                      <>
                        <div className="grid gap-4 sm:grid-cols-3">
                          {Array.from({ length: 3 }, (_, i) => (
                            <div
                              key={i}
                              className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs"
                            >
                              <Skeleton className="h-8 w-20" />
                              <Skeleton className="mt-2 h-3.5 w-28" />
                            </div>
                          ))}
                        </div>
                        <section className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs sm:p-6">
                          <Skeleton className="h-5 w-40" />
                          <Skeleton className="mt-1.5 h-3.5 w-52" />
                          <Skeleton className="mt-6 h-[320px] w-full rounded-xl" />
                        </section>
                      </>
                    ) : (
                      <>
                        {/* Summary Metric Cards */}
                        <div className="grid gap-4 sm:grid-cols-3">
                          {[
                            {
                              value:
                                attendanceRate === null
                                  ? "—"
                                  : `${attendanceRate}%`,
                              label: "Attendance rate",
                            },
                            {
                              value:
                                attendedSessions === null
                                  ? "—"
                                  : `${attendedSessions}${totalSessions === null ? "" : `/${totalSessions}`}`,
                              label: "Sessions attended",
                            },
                            {
                              value:
                                absentStudents === null
                                  ? "—"
                                  : String(absentStudents),
                              label: "Absent students",
                            },
                          ].map((metric) => (
                            <div
                              key={metric.label}
                              className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs"
                            >
                              <p className="text-2xl font-semibold tracking-tight text-neutral-900">
                                {metric.value}
                              </p>
                              <p className="mt-1 text-xs text-neutral-500">
                                {metric.label}
                              </p>
                            </div>
                          ))}
                        </div>

                        {/* Attendance Trend Chart */}
                        <section className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs sm:p-6">
                          <h2 className="text-base font-semibold text-neutral-900">
                            Attendance trend
                          </h2>
                          <p className="mt-0.5 text-xs text-neutral-500">
                            Attendance rate over time
                          </p>

                          <div className="mt-6 h-[320px] min-h-[320px] w-full min-w-0">
                            {attendance.length ? (
                              <ResponsiveContainer
                                width="100%"
                                height="100%"
                                minWidth={0}
                                minHeight={320}
                              >
                                <AreaChart
                                  data={attendance}
                                  margin={{
                                    top: 8,
                                    right: 16,
                                    left: 8,
                                    bottom: 8,
                                  }}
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
                                    tickFormatter={(value: number) =>
                                      `${value}%`
                                    }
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
                                  <Tooltip
                                    formatter={(value) => [
                                      `${value}%`,
                                      "Attendance",
                                    ]}
                                  />
                                  <Area
                                    type="linear"
                                    dataKey="rate"
                                    stroke="#4f59c7"
                                    strokeWidth={2}
                                    fill="#cfd4fc"
                                    fillOpacity={0.75}
                                    dot={{
                                      r: 3,
                                      fill: "#4f59c7",
                                      strokeWidth: 0,
                                    }}
                                    activeDot={{ r: 5, fill: "#4f59c7" }}
                                  />
                                </AreaChart>
                              </ResponsiveContainer>
                            ) : (
                              <div className="flex h-full items-center justify-center text-sm text-neutral-500">
                                No attendance trend is available for this
                                report.
                              </div>
                            )}
                          </div>

                          <p className="mt-2 text-center text-xs text-neutral-500">
                            Live session dates
                          </p>
                        </section>
                      </>
                    )}
                  </div>
                )}
              </div>
            ) : null}

            <Link
              href="/instructor/reports/history"
              className={cn(
                buttonVariants({ variant: "secondary" }),
                "h-10 gap-2 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50",
              )}
            >
              <ArrowLeft className="size-3.5 text-neutral-700" />
              Back to reports
            </Link>
          </div>
        )}
      </main>
    </>
  );
}

export default function ReportDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-neutral-50/70 px-4 py-6 sm:px-8 sm:py-8">
          <ReportDetailSkeleton />
        </main>
      }
    >
      <ReportDetailContent />
    </Suspense>
  );
}
