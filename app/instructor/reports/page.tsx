"use client";

import Link from "next/link";
import * as React from "react";
import { ChevronRight } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { buttonVariants } from "@/components/ui/button";
import { DeleteConfirmDialog } from "@/components/ui/delete-confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { SuccessToast } from "@/components/ui/toast";
import {
  deleteReport as deleteReportById,
  getReportDownload,
  instructorQueries,
  regenerateReport,
  sendReport,
  type ReportRecord,
} from "@/lib/instructor";
import { cn } from "@/lib/utils";
import {
  ReportsTable,
  ReportsTableSkeleton,
  type Report,
} from "@/components/instructor-dashboard/ReportsTable";

type Toast = {
  title: string;
  message: string;
  tone: "success" | "error";
};

function formatReportDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en", { month: "short", day: "numeric" });
}

function toReportRow(report: ReportRecord): Report {
  const type =
    report.type === "ASSESSMENT"
      ? "Assessment"
      : report.type === "ATTENDANCE"
        ? "Attendance"
        : "Combined";
  const from = formatReportDate(report.fromDate);
  const to = formatReportDate(report.toDate);

  return {
    id: report.id,
    name: report.name ?? report.title ?? `${type} report`,
    type,
    period:
      from === "—" && to === "—"
        ? "—"
        : `${from}${to !== "—" ? ` - ${to}` : ""}`,
    generated: formatReportDate(report.createdAt),
    status:
      report.status === "PROCESSING"
        ? "Processing"
        : report.status === "FAILED"
          ? "Failed"
          : "Ready",
  };
}

const quickActions = [
  {
    title: "Assessment analysis",
    description: "Explore scores, question results, and student submissions",
    href: "/instructor/reports/assessment",
    label: "Get report",
  },
  {
    title: "Attendance report",
    description: "Review live session attendance and student records",
    href: "/instructor/reports/attendance",
    label: "Get report",
  },
  {
    title: "Generate report",
    description: "Build a downloadable report for your track",
    href: "/instructor/reports/generate",
    label: "Generate",
  },
];

export default function ReportsPage() {
  const queryClient = useQueryClient();
  const tracksQuery = useQuery(instructorQueries.myTracks());
  const selectedTrack = tracksQuery.data?.[0];
  const reportFilters = {
    page: 1,
    limit: 4,
    ...(selectedTrack
      ? { cohortId: selectedTrack.cohortId, trackId: selectedTrack.trackId }
      : {}),
  };
  const reportsQuery = useQuery({
    ...instructorQueries.reports(reportFilters),
    enabled: tracksQuery.isSuccess,
  });
  const [deleteTarget, setDeleteTarget] = React.useState<Report | null>(null);
  const [toast, setToast] = React.useState<Toast | null>(null);
  const dismissToast = React.useCallback(() => setToast(null), []);

  const refreshReports = () =>
    queryClient.invalidateQueries({ queryKey: ["instructor", "reports"] });

  const deleteMutation = useMutation({
    mutationFn: deleteReportById,
    onSuccess: () => {
      setToast({
        title: "Report deleted",
        message: `“${deleteTarget?.name ?? "Report"}” has been deleted.`,
        tone: "success",
      });
      setDeleteTarget(null);
      void refreshReports();
    },
    onError: (error) =>
      setToast({
        title: "Could not delete report",
        message:
          error instanceof Error ? error.message : "Could not delete report.",
        tone: "error",
      }),
  });

  const regenerateMutation = useMutation({
    mutationFn: regenerateReport,
    onSuccess: () => {
      setToast({
        title: "Report generation restarted",
        message: "The report is being generated again.",
        tone: "success",
      });
      void refreshReports();
    },
    onError: (error) =>
      setToast({
        title: "Could not regenerate report",
        message:
          error instanceof Error
            ? error.message
            : "Could not regenerate report.",
        tone: "error",
      }),
  });

  const downloadMutation = useMutation({
    mutationFn: getReportDownload,
    onSuccess: (download) => {
      const url = download?.downloadUrl;

      if (!url) {
        setToast({
          title: "Download unavailable",
          message: "The API did not return a download URL.",
          tone: "error",
        });
        return;
      }

      window.location.assign(url);
    },
    onError: (error) =>
      setToast({
        title: "Could not download report",
        message:
          error instanceof Error ? error.message : "Could not download report.",
        tone: "error",
      }),
  });

  const sendMutation = useMutation({
    mutationFn: sendReport,
    onSuccess: async (share) => {
      const url =
        share.shareUrl ??
        share.url ??
        new URL(
          `/instructor/reports/view?shareToken=${encodeURIComponent(share.shareToken)}`,
          window.location.origin,
        ).toString();
      try {
        await navigator.clipboard.writeText(url);
        setToast({
          title: "Share link copied",
          message: "The report link is on your clipboard.",
          tone: "success",
        });
      } catch (error) {
        const reason =
          error instanceof Error ? error.message : "Clipboard access failed.";
        setToast({
          title: "Share link created",
          message: `Could not copy it: ${reason}`,
          tone: "error",
        });
      }
    },
    onError: (error) =>
      setToast({
        title: "Could not create share link",
        message:
          error instanceof Error
            ? error.message
            : "Could not create share link.",
        tone: "error",
      }),
  });

  const deleteReport = () => {
    if (!deleteTarget) return;
    deleteMutation.mutate(deleteTarget.id);
  };

  const reports = (reportsQuery.data?.items ?? []).map(toReportRow);
  const cohort = selectedTrack?.cohort;
  const cohortPeriod =
    cohort?.startDate && cohort.endDate
      ? `${formatReportDate(cohort.startDate)} - ${formatReportDate(cohort.endDate)}, ${cohort.year}`
      : (cohort?.name ?? "Your assigned cohort");
  const trackName = selectedTrack?.track?.name ?? "Your assigned track";

  return (
    <>
      <InstructorNavbar
        breadcrumb={[
          "Insights",
          { label: "Reports", href: "/instructor/reports" },
        ]}
      />
      <main className="min-h-[calc(100vh-4rem)] bg-neutral-50/70 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Page Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                Reports overview
              </h1>
              <div className="mt-1 text-xs text-neutral-500">
                {tracksQuery.isLoading ? (
                  <Skeleton className="h-4 w-52" />
                ) : (
                  <p>
                    {trackName}
                    {cohort ? ` · ${cohort.name} · ${cohortPeriod}` : ""}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {tracksQuery.isLoading ? (
                <>
                  <Skeleton className="h-7 w-28 rounded-lg" />
                  <Skeleton className="h-7 w-24 rounded-lg" />
                </>
              ) : (
                <>
                  <span className="rounded-lg border border-neutral-200/80 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs">
                    {trackName}
                  </span>
                  {cohort && (
                    <span className="rounded-lg border border-neutral-200/80 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs">
                      {cohort.name}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Quick Action Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            {quickActions.map((item) => (
              <article
                key={item.title}
                className="flex flex-col items-start justify-between rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs"
              >
                <div>
                  <h2 className="text-[15px] font-semibold text-neutral-900">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
                    {item.description}
                  </p>
                </div>
                <Link
                  href={item.href}
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "sm" }),
                    "mt-4 rounded-lg border border-neutral-200/70 bg-neutral-100/80 px-3.5 text-xs font-medium text-neutral-800 shadow-none hover:bg-neutral-200/70",
                  )}
                >
                  {item.label}
                </Link>
              </article>
            ))}
          </div>

          {/* Recently Generated Reports */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold tracking-tight text-neutral-900">
                Recently generated reports
              </h2>
              <Link
                href="/instructor/reports/history"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "sm" }),
                  "gap-1 rounded-lg border border-neutral-200/80 bg-white px-3 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50",
                )}
              >
                View all
                <ChevronRight className="size-3.5 text-neutral-500" />
              </Link>
            </div>

            <div className="rounded-2xl border border-neutral-200/70 bg-white p-4 shadow-2xs sm:p-6">
              {tracksQuery.isError || reportsQuery.isError ? (
                <p
                  role="alert"
                  className="py-8 text-center text-sm text-red-600"
                >
                  {tracksQuery.error instanceof Error
                    ? tracksQuery.error.message
                    : reportsQuery.error instanceof Error
                      ? reportsQuery.error.message
                      : "Could not load reports."}
                </p>
              ) : tracksQuery.isLoading || reportsQuery.isLoading ? (
                <ReportsTableSkeleton />
              ) : (
                <ReportsTable
                  reports={reports}
                  onDelete={setDeleteTarget}
                  onRetry={(id) => regenerateMutation.mutate(id)}
                  onDownload={(id) => downloadMutation.mutate(id)}
                  onSend={(id) => sendMutation.mutate(id)}
                />
              )}
            </div>
          </section>
        </div>
      </main>

      <DeleteConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        itemName={deleteTarget?.name ?? "report"}
        isPending={deleteMutation.isPending}
        onConfirm={deleteReport}
      />

      {toast && (
        <SuccessToast
          key={`${toast.tone}-${toast.title}-${toast.message}`}
          {...toast}
          onDismiss={dismissToast}
        />
      )}
    </>
  );
}
