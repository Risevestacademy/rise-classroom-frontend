"use client";

import * as React from "react";
import { ChevronDown, Filter, Search } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { Button } from "@/components/ui/button";
import { DeleteConfirmDialog } from "@/components/ui/delete-confirm-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SuccessToast } from "@/components/ui/toast";
import {
  deleteReport,
  getReportDownload,
  instructorQueries,
  regenerateReport,
  sendReport,
  type ReportRecord,
  type ReportStatus,
  type ReportType,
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

function reportRow(report: ReportRecord): Report {
  const type =
    report.type === "ASSESSMENT"
      ? "Assessment"
      : report.type === "ATTENDANCE"
        ? "Attendance"
        : "Combined";
  const from = report.fromDate
    ? new Date(report.fromDate).toLocaleDateString("en", {
        month: "short",
        day: "numeric",
      })
    : "";
  const to = report.toDate
    ? new Date(report.toDate).toLocaleDateString("en", {
        month: "short",
        day: "numeric",
      })
    : "";

  return {
    id: report.id,
    name: report.name ?? report.title ?? `${type} report`,
    type,
    period: from || to ? `${from}${from && to ? " - " : ""}${to}` : "—",
    generated: report.createdAt
      ? new Date(report.createdAt).toLocaleDateString("en", {
          month: "short",
          day: "numeric",
        })
      : "—",
    status:
      report.status === "PROCESSING"
        ? "Processing"
        : report.status === "FAILED"
          ? "Failed"
          : "Ready",
  };
}

export default function ReportsHistoryPage() {
  const queryClient = useQueryClient();
  const tracksQuery = useQuery(instructorQueries.myTracks());
  const selectedTrack = tracksQuery.data?.[0];
  const [search, setSearch] = React.useState("");
  const [showFilters, setShowFilters] = React.useState(true);
  const [type, setType] = React.useState<ReportType | "">("");
  const [status, setStatus] = React.useState<ReportStatus | "">("");
  const [page, setPage] = React.useState(1);
  const [deleteTarget, setDeleteTarget] = React.useState<Report | null>(null);
  const [toast, setToast] = React.useState<Toast | null>(null);
  const dismissToast = React.useCallback(() => setToast(null), []);

  const filters = {
    page,
    limit: 10,
    ...(type ? { type } : {}),
    ...(status ? { status } : {}),
    ...(selectedTrack
      ? { cohortId: selectedTrack.cohortId, trackId: selectedTrack.trackId }
      : {}),
  };

  const reportsQuery = useQuery({
    ...instructorQueries.reports(filters),
    enabled: tracksQuery.isSuccess,
  });

  const refreshReports = () =>
    queryClient.invalidateQueries({ queryKey: ["instructor", "reports"] });

  const deleteMutation = useMutation({
    mutationFn: deleteReport,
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
      const url = download?.signedUrl ?? download?.downloadUrl ?? download?.url;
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

  const reports = (reportsQuery.data?.items ?? []).map(reportRow);
  const filtered = reports.filter((report) =>
    `${report.name} ${report.type} ${report.period}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteMutation.mutate(deleteTarget.id);
  };

  return (
    <>
      <InstructorNavbar
        breadcrumb={[
          "Insights",
          { label: "Reports", href: "/instructor/reports" },
          { label: "History", href: "/instructor/reports/history" },
        ]}
      />
      <main className="min-h-[calc(100vh-4rem)] bg-neutral-50/70 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Page Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                Reports history
              </h1>
              <p className="mt-1 text-xs text-neutral-500">
                View and manage previously generated reports.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {tracksQuery.isLoading ? (
                <>
                  <Skeleton className="h-7 w-28 rounded-lg" />
                  <Skeleton className="h-7 w-24 rounded-lg" />
                </>
              ) : (
                selectedTrack && (
                  <>
                    <span className="rounded-lg border border-neutral-200/80 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs">
                      {selectedTrack.track.name}
                    </span>
                    <span className="rounded-lg border border-neutral-200/80 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs">
                      {selectedTrack.cohort?.name ?? "Assigned cohort"}
                    </span>
                  </>
                )
              )}
            </div>
          </div>

          {/* Search & Filter Card */}
          <section className="space-y-4 rounded-2xl border border-neutral-200/70 bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
                <Input
                  type="search"
                  aria-label="Search reports"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search reports"
                  className="h-10 rounded-lg border-neutral-200/90 bg-white pl-9 text-sm shadow-2xs"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowFilters((current) => !current)}
                className={cn(
                  "h-10 gap-2 rounded-lg border border-neutral-200/80 bg-white px-3.5 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50",
                  showFilters && "bg-neutral-100/70",
                )}
              >
                <Filter className="size-3.5 text-neutral-600" />
                Filter
              </Button>
            </div>

            {showFilters && (
              <div className="grid gap-4 sm:max-w-xl sm:grid-cols-2">
                <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-neutral-800">
                  Report type
                  <div className="relative">
                    <select
                      aria-label="Report type"
                      value={type}
                      onChange={(event) => {
                        setType(event.target.value as ReportType | "");
                        setPage(1);
                      }}
                      className="h-10 w-full appearance-none rounded-lg border border-neutral-200/90 bg-white pr-10 pl-3.5 text-sm font-normal text-neutral-800 shadow-2xs outline-none transition-colors focus:border-neutral-400"
                    >
                      <option value="">All types</option>
                      <option value="ASSESSMENT">Assessment</option>
                      <option value="ATTENDANCE">Attendance</option>
                      <option value="COMBINED">Combined</option>
                    </select>
                    <ChevronDown
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-neutral-500"
                    />
                  </div>
                </label>

                <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-neutral-800">
                  Status
                  <div className="relative">
                    <select
                      aria-label="Status"
                      value={status}
                      onChange={(event) => {
                        setStatus(event.target.value as ReportStatus | "");
                        setPage(1);
                      }}
                      className="h-10 w-full appearance-none rounded-lg border border-neutral-200/90 bg-white pr-10 pl-3.5 text-sm font-normal text-neutral-800 shadow-2xs outline-none transition-colors focus:border-neutral-400"
                    >
                      <option value="">All statuses</option>
                      <option value="PROCESSING">Processing</option>
                      <option value="READY">Ready</option>
                      <option value="FAILED">Failed</option>
                    </select>
                    <ChevronDown
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-neutral-500"
                    />
                  </div>
                </label>
              </div>
            )}
          </section>

          {/* Table Header Row */}
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight text-neutral-900">
              Recently generated reports
            </h2>
          </div>

          {/* Reports Table Card */}
          <div className="rounded-2xl border border-neutral-200/70 bg-white p-4 shadow-2xs sm:p-6">
            {tracksQuery.isError || reportsQuery.isError ? (
              <p role="alert" className="py-8 text-center text-sm text-red-600">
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
                reports={filtered}
                onDelete={setDeleteTarget}
                onRetry={(id) => regenerateMutation.mutate(id)}
                onDownload={(id) => downloadMutation.mutate(id)}
                onSend={(id) => sendMutation.mutate(id)}
              />
            )}

            {reportsQuery.data && reportsQuery.data.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-4 text-sm text-neutral-600">
                <span>
                  Page {reportsQuery.data.page} of{" "}
                  {reportsQuery.data.totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => current - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={page >= reportsQuery.data.totalPages}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <DeleteConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        itemName={deleteTarget?.name ?? "report"}
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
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
