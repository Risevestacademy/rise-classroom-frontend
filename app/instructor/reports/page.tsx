"use client";

import Link from "next/link";
import * as React from "react";
import {
  ArrowDownToLine,
  BarChart3,
  Check,
  ChevronRight,
  MoreHorizontal,
  RotateCw,
  Send,
  Trash2,
  X,
} from "lucide-react";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Report = {
  id: string;
  name: string;
  type: "Assessment" | "Attendance" | "Combined";
  period: string;
  generated: string;
  status: "Ready" | "Processing" | "Failed";
};

const sampleReports: Report[] = [
  {
    id: "assessment",
    name: "September assessment results",
    type: "Assessment",
    period: "Sep 1-30",
    generated: "Oct 2",
    status: "Ready",
  },
  {
    id: "attendance",
    name: "August attendance summary",
    type: "Attendance",
    period: "Aug 1-31",
    generated: "Sep 1",
    status: "Ready",
  },
  {
    id: "processing",
    name: "Product Design cohort report",
    type: "Combined",
    period: "Jul 1-31",
    generated: "Aug 1",
    status: "Processing",
  },
  {
    id: "failed",
    name: "Product Design cohort report",
    type: "Combined",
    period: "Jul 1-31",
    generated: "Aug 1",
    status: "Failed",
  },
];

function downloadReport(report: Report) {
  const rows = [
    ["Report", "Type", "Period", "Generated", "Status"],
    [report.name, report.type, report.period, report.generated, report.status],
  ];
  const csv = rows
    .map((row) =>
      row.map((field) => `"${field.replaceAll('"', '""')}"`).join(","),
    )
    .join("\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${report.name.toLowerCase().replaceAll(" ", "-")}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function StatusBadge({ value }: { value: Report["status"] }) {
  const styles: Record<Report["status"], string> = {
    Ready: "border-emerald-200 bg-emerald-50/70 text-emerald-700",
    Processing: "border-blue-200 bg-blue-50/70 text-blue-600",
    Failed: "border-red-200 bg-red-50/70 text-red-600",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[value],
      )}
    >
      {value}
    </span>
  );
}

function ReportsTable({
  reports,
  onDelete,
  onRetry,
  onNotify,
}: {
  reports: Report[];
  onDelete: (report: Report) => void;
  onRetry: (id: string) => void;
  onNotify: (message: string) => void;
}) {
  const [menuId, setMenuId] = React.useState<string | null>(null);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[690px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-neutral-100/80 text-[11px] font-medium tracking-wider text-neutral-500 uppercase">
            <th className="rounded-l-lg px-4 py-3 font-medium">Report</th>
            <th className="px-4 py-3 font-medium">Type</th>
            <th className="px-4 py-3 font-medium">Period</th>
            <th className="px-4 py-3 font-medium">Generated</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="rounded-r-lg px-4 py-3 text-center font-medium">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">
          {reports.map((report) => (
            <tr
              key={report.id}
              className="transition-colors hover:bg-neutral-50/70"
            >
              <td className="px-4 py-4 font-normal text-neutral-800">
                {report.name}
              </td>
              <td className="px-4 py-4 text-neutral-600">{report.type}</td>
              <td className="px-4 py-4 text-neutral-600">{report.period}</td>
              <td className="px-4 py-4 text-neutral-600">{report.generated}</td>
              <td className="px-4 py-4">
                <StatusBadge value={report.status} />
              </td>
              <td className="relative px-4 py-4 text-center">
                {report.status === "Ready" && (
                  <>
                    <button
                      type="button"
                      aria-label={`Actions for ${report.name}`}
                      aria-expanded={menuId === report.id}
                      onClick={() =>
                        setMenuId(menuId === report.id ? null : report.id)
                      }
                      className="inline-flex items-center justify-center rounded-md p-1.5 text-neutral-700 hover:bg-neutral-100"
                    >
                      <MoreHorizontal className="size-4" />
                    </button>
                    {menuId === report.id && (
                      <div className="absolute top-11 right-4 z-20 w-48 rounded-xl border border-neutral-200 bg-white p-1.5 text-left shadow-lg">
                        <Link
                          href="/instructor/reports/view"
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
                        >
                          <BarChart3 className="size-4" /> View report
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            downloadReport(report);
                            setMenuId(null);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-100"
                        >
                          <ArrowDownToLine className="size-4" /> Download report
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNotify(`A link to “${report.name}” is ready to share.`);
                            setMenuId(null);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-100"
                        >
                          <Send className="size-4" /> Send report
                        </button>
                        <div className="my-1 border-t border-neutral-200" />
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(report);
                            setMenuId(null);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="size-4" /> Delete report
                        </button>
                      </div>
                    )}
                  </>
                )}
                {report.status === "Failed" && (
                  <button
                    type="button"
                    aria-label="Retry report"
                    onClick={() => onRetry(report.id)}
                    className="inline-flex items-center justify-center rounded-md p-1.5 text-neutral-700 hover:bg-neutral-100"
                  >
                    <RotateCw className="size-3.5" />
                  </button>
                )}
              </td>
            </tr>
          ))}
          {reports.length === 0 && (
            <tr>
              <td
                colSpan={6}
                className="px-4 py-12 text-center text-sm text-neutral-500"
              >
                No reports to show.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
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
  const [reports, setReports] = React.useState(sampleReports);
  const [deleteTarget, setDeleteTarget] = React.useState<Report | null>(null);
  const [toast, setToast] = React.useState("");

  const deleteReport = () => {
    if (!deleteTarget) return;
    setReports((current) =>
      current.filter((report) => report.id !== deleteTarget.id),
    );
    setToast(`“${deleteTarget.name}” has been deleted.`);
    setDeleteTarget(null);
  };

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
              <p className="mt-1 text-xs text-neutral-500">
                Product Design · Cohort 2026 · Jan 13 - Dec 13, 2026
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg border border-neutral-200/80 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs">
                Product Design
              </span>
              <span className="rounded-lg border border-neutral-200/80 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs">
                Jan 13 - Dec 13
              </span>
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
              <ReportsTable
                reports={reports}
                onDelete={setDeleteTarget}
                onRetry={(id) =>
                  setReports((current) =>
                    current.map((report) =>
                      report.id === id
                        ? { ...report, status: "Processing" }
                        : report,
                    ),
                  )
                }
                onNotify={setToast}
              />
            </div>
          </section>
        </div>
      </main>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-800/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-xl"
          >
            <div className="mx-auto flex size-16 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <Trash2 className="size-8" />
            </div>
            <h2
              id="delete-title"
              className="mt-4 text-xl font-semibold text-neutral-800"
            >
              Delete this report?
            </h2>
            <p className="mt-2 text-sm text-neutral-500">
              This will remove the report from your history. This action cannot
              be undone.
            </p>
            <p className="mt-3 font-medium text-neutral-700">
              {deleteTarget.name}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={deleteReport}>
                Delete report
              </Button>
            </div>
          </section>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed top-20 right-4 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-neutral-100 bg-white p-4 shadow-lg"
        >
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <Check className="size-4" />
          </span>
          <p className="flex-1 text-sm text-neutral-600">{toast}</p>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </>
  );
}