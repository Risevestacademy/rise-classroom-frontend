"use client";

import Link from "next/link";
import * as React from "react";
import {
  ArrowDownToLine,
  BarChart3,
  MoreHorizontal,
  RotateCw,
  Send,
  Trash2,
} from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type Report = {
  id: string;
  name: string;
  type: "Assessment" | "Attendance" | "Combined";
  period: string;
  generated: string;
  status: "Ready" | "Processing" | "Failed";
};

export function StatusBadge({ value }: { value: Report["status"] }) {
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

export function ReportsTable({
  reports,
  onDelete,
  onRetry,
  onDownload,
  onSend,
}: {
  reports: Report[];
  onDelete: (report: Report) => void;
  onRetry: (id: string) => void;
  onDownload: (id: string) => void;
  onSend: (id: string) => void;
}) {
  const [menuId, setMenuId] = React.useState<string | null>(null);

  return (
    <div className="overflow-visible">
      <table className="w-full border-collapse text-left text-sm">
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
        <tbody className="h-full divide-y divide-neutral-100">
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
                      <div className="absolute top-11 right-4 z-50 w-48 rounded-xl border border-neutral-200 bg-white p-1.5 text-left shadow-lg">
                        <Link
                          href={`/instructor/reports/view?id=${encodeURIComponent(report.id)}`}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
                        >
                          <BarChart3 className="size-4" /> View report
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            onDownload(report.id);
                            setMenuId(null);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-100"
                        >
                          <ArrowDownToLine className="size-4" /> Download report
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSend(report.id);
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

export function ReportsTableSkeleton() {
  const columns = [
    "Report",
    "Type",
    "Period",
    "Generated",
    "Status",
    "Actions",
  ];

  return (
    <div
      role="status"
      aria-label="Loading reports"
      className="w-full overflow-hidden"
    >
      <table className="w-full table-fixed border-collapse text-left text-sm">
        <thead>
          <tr className="bg-neutral-100/80 text-[11px] font-medium tracking-wider text-neutral-500 uppercase">
            {columns.map((column, index) => (
              <th
                key={column}
                className={cn(
                  "truncate px-2 py-3 font-medium sm:px-4",
                  index === 0 && "w-[26%] rounded-l-lg",
                  index === columns.length - 1 &&
                    "w-8 rounded-r-lg text-center sm:w-16",
                )}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">
          {Array.from({ length: 4 }, (_, index) => (
            <tr key={index}>
              <td className="px-2 py-4 sm:px-4">
                <Skeleton className="h-4 w-full max-w-36" />
              </td>
              <td className="px-2 py-4 sm:px-4">
                <Skeleton className="h-4 w-full max-w-20" />
              </td>
              <td className="px-2 py-4 sm:px-4">
                <Skeleton className="h-4 w-full max-w-28" />
              </td>
              <td className="px-2 py-4 sm:px-4">
                <Skeleton className="h-4 w-full max-w-16" />
              </td>
              <td className="px-2 py-4 sm:px-4">
                <Skeleton className="h-5 w-full max-w-20 rounded-full" />
              </td>
              <td className="px-2 py-4 sm:px-4">
                <Skeleton className="mx-auto h-7 w-7 rounded-md" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}