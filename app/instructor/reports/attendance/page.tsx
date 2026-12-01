"use client";

import Link from "next/link";
import * as React from "react";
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
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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

const trackOptions = [
  "Product Design",
  "Frontend Development",
  "Data Analytics",
];

const periodOptions = [
  "Sept 1 - Sept 30 2026",
  "Aug 1 - Aug 31 2026",
  "Jul 1 - Jul 31 2026",
];

const sessionOptions = ["All sessions", "Live sessions", "Workshops"];

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  required?: boolean;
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
        onChange={(event) => onChange(event.target.value)}
        className="h-11 rounded-lg border border-neutral-200/90 bg-white px-3.5 text-sm font-normal text-neutral-800 shadow-2xs outline-none transition-colors focus:border-neutral-400"
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function DateField({
  label,
  value,
  onChange,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-neutral-800">
      <span>
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </span>
      <input
        type="date"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="h-11 rounded-lg border border-neutral-200/90 bg-white px-3.5 text-sm font-normal text-neutral-600 shadow-2xs outline-none transition-colors focus:border-neutral-400"
      />
    </label>
  );
}

export default function AttendanceReportPage() {
  const [track, setTrack] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [period, setPeriod] = React.useState("Sept 1 - Sept 30 2026");
  const [session, setSession] = React.useState("All sessions");
  const [applied, setApplied] = React.useState(false);

  const canApply = Boolean(track && from && to);

  const handleApply = () => {
    if (!canApply) return;
    const formatDate = (date: string) =>
      new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    setPeriod(`${formatDate(from)} - ${formatDate(to)}`);
    setApplied(true);
  };

  const changeFilter =
    (setter: (value: string) => void) => (value: string) => {
      setter(value);
      setApplied(false);
    };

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
              <p className="mt-1 text-xs text-neutral-500">
                Product Design · Cohort 2026 · Jan 13 – Dec 13, 2026
              </p>
            </div>
            {applied && (
              <Link
                href="/instructor/reports/generate"
                className="h-10 rounded-lg bg-[#111528] px-4 text-xs font-medium text-white shadow-xs hover:bg-[#1a203c]"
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
                  placeholder="Select track"
                  value={track}
                  onChange={changeFilter(setTrack)}
                  options={trackOptions}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <DateField
                    label="From date"
                    required
                    value={from}
                    onChange={changeFilter(setFrom)}
                  />
                  <DateField
                    label="To date"
                    required
                    value={to}
                    onChange={changeFilter(setTo)}
                  />
                </div>
                <SelectField
                  label="All sessions"
                  required
                  value={session}
                  onChange={changeFilter(setSession)}
                  options={sessionOptions}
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
                <div className="grid gap-4 md:grid-cols-3">
                  <SelectField
                    label="Track"
                    required
                    value={track}
                    onChange={changeFilter(setTrack)}
                    options={trackOptions}
                  />
                  <SelectField
                    label="Period"
                    required
                    value={period}
                    onChange={changeFilter(setPeriod)}
                    options={periodOptions}
                  />
                  <SelectField
                    label="Session"
                    required
                    value={session}
                    onChange={changeFilter(setSession)}
                    options={sessionOptions}
                  />
                </div>
                <div className="mt-4 flex justify-end">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!track}
                    onClick={() => setApplied(true)}
                    className="h-9 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50"
                  >
                    Apply filters
                  </Button>
                </div>
              </section>

              {/* Summary Metric Cards */}
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  {
                    value: "85%",
                    label: "Attendance rate",
                    note: "↑ +5 vs previous period",
                    positive: true,
                  },
                  {
                    value: "10/12",
                    label: "Sessions attended",
                    note: "↑ +3 vs previous period",
                    positive: true,
                  },
                  {
                    value: "6",
                    label: "Absent students",
                    note: "↓ -2 vs previous period",
                    positive: false,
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
                    <p
                      className={cn(
                        "mt-2 text-xs font-medium",
                        metric.positive
                          ? "text-emerald-600"
                          : "text-neutral-600",
                      )}
                    >
                      {metric.note}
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
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    minWidth={0}
                    minHeight={320}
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
            </>
          )}
        </div>
      </main>
    </>
  );
}