"use client";

import Link from "next/link";
import { ArrowDownToLine, ArrowLeft } from "lucide-react";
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
import { cn } from "@/lib/utils";

const scores = [
  { range: "0–59%", students: 3 },
  { range: "60–69%", students: 33 },
  { range: "70–79%", students: 43 },
  { range: "80–89%", students: 15 },
  { range: "90–100%", students: 10 },
];

const attendance = [
  { date: "Sept 2", rate: 65 },
  { date: "Sept 4", rate: 100 },
  { date: "Sept 7", rate: 31 },
  { date: "Sept 9", rate: 90 },
  { date: "Sept 11", rate: 41 },
  { date: "Sept 14", rate: 55 },
  { date: "Sept 16", rate: 19 },
  { date: "Sept 18", rate: 84 },
  { date: "Sept 21", rate: 73 },
  { date: "Sept 23", rate: 100 },
  { date: "Sept 25", rate: 100 },
  { date: "Sept 28", rate: 72 },
];

const summaryMetrics = [
  { value: "78%", label: "Average score" },
  { value: "84%", label: "Pass rate" },
  { value: "46/50", label: "Submissions" },
];

function downloadReport() {
  const rows = [
    [
      "Report",
      "Type",
      "Period",
      "Generated",
      "Average score",
      "Pass rate",
      "Submissions",
    ],
    [
      "September assessment results",
      "Assessment",
      "Sep 1–30",
      "Oct 2",
      "78%",
      "84%",
      "46/50",
    ],
  ];
  const contents = rows
    .map((row) =>
      row.map((field) => `"${field.replaceAll('"', '""')}"`).join(","),
    )
    .join("\n");
  const url = URL.createObjectURL(
    new Blob([contents], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "september-assessment-results.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export default function ReportDetailPage() {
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
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                September assessment results
              </h1>
              <p className="mt-1 text-xs text-neutral-500">
                Assessment report · Sep 1–30 · Generated Oct 2
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={downloadReport}
              className="h-10 gap-2 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50"
            >
              <ArrowDownToLine className="size-3.5 text-neutral-700" />
              Download report
            </Button>
          </div>

          {/* Report Summary */}
          <section className="rounded-2xl border border-neutral-200/70 bg-white p-6 shadow-2xs">
            <h2 className="text-[15px] font-semibold text-neutral-900">
              Report summary
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Product Design · Cohort 2026
            </p>
            <div className="mt-5 grid gap-4 border-t border-neutral-100 pt-5 sm:grid-cols-3">
              {summaryMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-xl border border-neutral-200/60 bg-neutral-50/80 p-4"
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
          </section>

          {/* Score Distribution */}
          <section className="rounded-2xl border border-neutral-200/70 bg-white p-6 shadow-2xs">
            <h2 className="text-[15px] font-semibold text-neutral-900">
              Score distribution
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Number of students per score range
            </p>
            <div className="mt-5 h-[300px] min-h-[300px] w-full min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                minHeight={300}
              >
                <BarChart
                  data={scores}
                  margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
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
                    domain={[0, 60]}
                    ticks={[0, 15, 30, 45, 60]}
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#6b7280" }}
                    axisLine={{ stroke: "#e5e7eb" }}
                    tickLine={false}
                    label={{
                      value: "Number of students",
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
                    cursor={{ fill: "rgba(99, 102, 241, 0.06)" }}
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
            </div>
            <p className="mt-2 text-center text-xs text-neutral-500">
              Score ranges
            </p>
          </section>

          {/* Attendance Trend */}
          <section className="rounded-2xl border border-neutral-200/70 bg-white p-6 shadow-2xs">
            <h2 className="text-[15px] font-semibold text-neutral-900">
              Attendance trend
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Attendance rate over time
            </p>
            <div className="mt-5 h-[300px] min-h-[300px] w-full min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                minHeight={300}
              >
                <AreaChart
                  data={attendance}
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
                  <Tooltip
                    formatter={(value) => [`${value}%`, "Attendance"]}
                  />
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
          </section>

          {/* Back Link */}
          <div className="pt-1">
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
        </div>
      </main>
    </>
  );
}