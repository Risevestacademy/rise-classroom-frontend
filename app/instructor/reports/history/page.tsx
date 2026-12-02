"use client";

import Link from "next/link";
import * as React from "react";
import {
  ArrowDownToLine,
  BarChart3,
  ChevronRight,
  Filter,
  MoreHorizontal,
  RotateCw,
  Search,
  Send,
  Trash2,
} from "lucide-react";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    id: "1",
    name: "September assessment results",
    type: "Assessment",
    period: "Sep 1–30",
    generated: "Oct 2",
    status: "Ready",
  },
  {
    id: "2",
    name: "August attendance summary",
    type: "Attendance",
    period: "Aug 1–31",
    generated: "Sep 1",
    status: "Ready",
  },
  {
    id: "3",
    name: "Product Design cohort report",
    type: "Combined",
    period: "Jul 1–31",
    generated: "Aug 1",
    status: "Processing",
  },
  {
    id: "4",
    name: "Product Design cohort report",
    type: "Combined",
    period: "Jul 1–31",
    generated: "Aug 1",
    status: "Failed",
  },
];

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

export default function ReportsHistoryPage() {
  const [reports, setReports] = React.useState(sampleReports);
  const [search, setSearch] = React.useState("");
  const [showFilters, setShowFilters] = React.useState(true);
  const [type, setType] = React.useState("All types");
  const [status, setStatus] = React.useState("All statuses");
  const [menuId, setMenuId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Report | null>(null);

  const filtered = reports.filter(
    (report) =>
      `${report.name} ${report.type} ${report.period}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (type === "All types" || report.type === type) &&
      (status === "All statuses" || report.status === status),
  );

  const handleDelete = () => {
    if (!deleteTarget) return;
    setReports((current) =>
      current.filter((item) => item.id !== deleteTarget.id),
    );
    setDeleteTarget(null);
  };

  const handleRetry = (id: string) => {
    setReports((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status: "Processing" } : item,
      ),
    );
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
              <span className="rounded-lg border border-neutral-200/80 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs">
                Product Design
              </span>
              <span className="rounded-lg border border-neutral-200/80 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs">
                Jan 13 – Dec 13
              </span>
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
                  <select
                    aria-label="Report type"
                    value={type}
                    onChange={(event) => setType(event.target.value)}
                    className="h-10 rounded-lg border border-neutral-200/90 bg-white px-3 text-sm font-normal text-neutral-800 shadow-2xs outline-none transition-colors focus:border-neutral-400"
                  >
                    {["All types", "Assessment", "Attendance", "Combined"].map(
                      (item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ),
                    )}
                  </select>
                </label>

                <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-neutral-800">
                  Status
                  <select
                    aria-label="Status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                    className="h-10 rounded-lg border border-neutral-200/90 bg-white px-3 text-sm font-normal text-neutral-800 shadow-2xs outline-none transition-colors focus:border-neutral-400"
                  >
                    {["All statuses", "Ready", "Processing", "Failed"].map(
                      (item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ),
                    )}
                  </select>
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-[690px] border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-neutral-100/80 text-[11px] font-medium tracking-wider text-neutral-500 uppercase">
                    <th className="rounded-l-lg px-4 py-3 font-medium">
                      Report
                    </th>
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
                  {filtered.map((report) => (
                    <tr
                      key={report.id}
                      className="transition-colors hover:bg-neutral-50/70"
                    >
                      <td className="px-4 py-4 font-normal text-neutral-800">
                        {report.name}
                      </td>
                      <td className="px-4 py-4 text-neutral-600">
                        {report.type}
                      </td>
                      <td className="px-4 py-4 text-neutral-600">
                        {report.period}
                      </td>
                      <td className="px-4 py-4 text-neutral-600">
                        {report.generated}
                      </td>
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
                                  <BarChart3 className="size-4" />
                                  View report
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => setMenuId(null)}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-100"
                                >
                                  <ArrowDownToLine className="size-4" />
                                  Download report
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setMenuId(null)}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-100"
                                >
                                  <Send className="size-4" />
                                  Send report
                                </button>
                                <div className="my-1 border-t border-neutral-200" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteTarget(report);
                                    setMenuId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="size-4" />
                                  Delete report
                                </button>
                              </div>
                            )}
                          </>
                        )}
                        {report.status === "Failed" && (
                          <button
                            type="button"
                            aria-label="Retry report"
                            onClick={() => handleRetry(report.id)}
                            className="inline-flex items-center justify-center rounded-md p-1.5 text-neutral-700 hover:bg-neutral-100"
                          >
                            <RotateCw className="size-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <p className="p-10 text-center text-sm text-neutral-500">
                  No reports match these filters.
                </p>
              )}
            </div>
          </div>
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
              <Button variant="destructive" onClick={handleDelete}>
                Delete report
              </Button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}