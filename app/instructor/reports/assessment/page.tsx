"use client";

import Link from "next/link";
import * as React from "react";
import { Plus } from "lucide-react";
import {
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
  { range: "0-59%", students: 3 },
  { range: "60-69%", students: 33 },
  { range: "70-79%", students: 43 },
  { range: "80-89%", students: 15 },
  { range: "90-100%", students: 10 },
];

const trackOptions = [
  "Product Design",
  "Frontend Development",
  "Data Analytics",
];

const assessmentOptions = [
  "User Research",
  "Product Thinking",
  "Design Systems",
];

const periodOptions = [
  "Sept 1 - Sept 30 2026",
  "Aug 1 - Aug 31 2026",
  "Jul 1 - Jul 31 2026",
];

function SelectField({
  label,
  optionalLabel,
  options,
  value,
  onChange,
  required = false,
}: {
  label: string;
  optionalLabel?: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-neutral-800">
      <span>
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
        {optionalLabel && (
          <span className="ml-1 font-normal text-neutral-400">
            {optionalLabel}
          </span>
        )}
      </span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 rounded-lg border border-neutral-200/90 bg-white px-3.5 text-sm font-normal text-neutral-800 shadow-2xs outline-none transition-colors focus:border-neutral-400"
      >
        <option value="">Select {label.toLowerCase()}</option>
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
  optionalLabel,
  value,
  onChange,
}: {
  label: string;
  optionalLabel?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-neutral-800">
      <span>
        {label}
        {optionalLabel && (
          <span className="ml-1 font-normal text-neutral-400">
            {optionalLabel}
          </span>
        )}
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

export default function AssessmentReportPage() {
  const [track, setTrack] = React.useState("");
  const [assessment, setAssessment] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [period, setPeriod] = React.useState("Sept 1 - Sept 30 2026");
  const [applied, setApplied] = React.useState(false);

  const canApply = Boolean(track && assessment);

  const handleApply = () => {
    if (!canApply) return;
    if (from || to) {
      const formatDate = (date: string) =>
        date
          ? new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "";
      setPeriod(
        `${formatDate(from) || "Start"} - ${formatDate(to) || "Today"}`,
      );
    }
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
          "Assessment analysis",
        ]}
      />
      <main className="min-h-[calc(100vh-4rem)] bg-neutral-50/70 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                Assessment analysis
              </h1>
              <p className="mt-1 text-xs text-neutral-500">
                Product Design · Cohort 2026 · Jan 13 - Dec 13, 2026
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
                  options={trackOptions}
                  value={track}
                  onChange={changeFilter(setTrack)}
                />
                <SelectField
                  label="Assessment"
                  required
                  options={assessmentOptions}
                  value={assessment}
                  onChange={changeFilter(setAssessment)}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <DateField
                    label="From date"
                    optionalLabel="(Optional)"
                    value={from}
                    onChange={changeFilter(setFrom)}
                  />
                  <DateField
                    label="To date"
                    optionalLabel="(Optional)"
                    value={to}
                    onChange={changeFilter(setTo)}
                  />
                </div>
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
                    options={trackOptions}
                    value={track}
                    onChange={changeFilter(setTrack)}
                  />
                  <SelectField
                    label="Assessment"
                    required
                    options={assessmentOptions}
                    value={assessment}
                    onChange={changeFilter(setAssessment)}
                  />
                  <SelectField
                    label="Period"
                    optionalLabel="(Optional)"
                    options={periodOptions}
                    value={period}
                    onChange={changeFilter(setPeriod)}
                  />
                </div>
                <div className="mt-4 flex justify-end">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!canApply}
                    onClick={handleApply}
                    className="h-9 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50"
                  >
                    Apply filters
                  </Button>
                </div>
              </section>

              {/* Summary Metric Cards */}
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  ["78%", "Average score"],
                  ["84%", "Pass rate"],
                  ["46/50", "Submissions"],
                ].map(([value, label]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-neutral-200/70 bg-white p-5 shadow-2xs"
                  >
                    <p className="text-2xl font-semibold tracking-tight text-neutral-900">
                      {value}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">{label}</p>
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
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    minWidth={0}
                    minHeight={320}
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
            </>
          )}
        </div>
      </main>
    </>
  );
}