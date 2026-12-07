"use client";

import * as React from "react";
import { Plus, ChevronDown } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { Button } from "@/components/ui/button";
import { SuccessToast } from "@/components/ui/toast";
import {
  generateReport,
  instructorKeys,
  instructorQueries,
} from "@/lib/instructor";
import {
  analyticsNumber,
  analyticsRows,
  analyticsRowNumber,
  analyticsValue,
  reportDateTime,
} from "@/lib/report-analytics";

type GenerationToast = {
  title: string;
  message: string;
  tone: "success" | "error";
};

function SelectField({
  label,
  optionalLabel,
  options,
  value,
  onChange,
  placeholder,
  required = false,
  disabled = false,
}: {
  label: string;
  optionalLabel?: string;
  placeholder?: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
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
      <div className="relative">
        <select
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full appearance-none rounded-lg border border-neutral-200/90 bg-white pr-10 pl-3.5 text-sm font-normal text-neutral-800 shadow-2xs outline-none transition-colors focus:border-neutral-400"
        >
          <option value="">
            {placeholder ?? `Select ${label.toLowerCase()}`}
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-neutral-500"
        />
      </div>
    </label>
  );
}

function DateField({
  label,
  optionalLabel,
  value,
  onChange,
  required = false,
}: {
  label: string;
  optionalLabel?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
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

function dateInputValue(value?: string | null) {
  return value?.slice(0, 10) ?? "";
}

function localDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function AttendanceReportPage() {
  const queryClient = useQueryClient();
  const tracksQuery = useQuery(instructorQueries.myTracks());
  const tracks = tracksQuery.data ?? [];
  const [track, setTrack] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [applied, setApplied] = React.useState(false);
  const [generationToast, setGenerationToast] =
    React.useState<GenerationToast | null>(null);
  const dismissGenerationToast = React.useCallback(
    () => setGenerationToast(null),
    [],
  );
  const selectedTrack = tracks.find((item) => item.id === track) ?? tracks[0];
  const today = localDateInputValue(new Date());
  const trackStartDate = dateInputValue(selectedTrack?.cohort?.startDate);
  const trackEndDate = dateInputValue(selectedTrack?.cohort?.endDate);
  const defaultToDate =
    trackEndDate && trackEndDate < today ? trackEndDate : today;
  const fromDate = from || trackStartDate;
  const toDate = to || defaultToDate;
  const analyticsFilters = selectedTrack
    ? {
        cohortId: selectedTrack.cohortId,
        trackId: selectedTrack.trackId,
        ...(fromDate ? { fromDate: reportDateTime(fromDate) } : {}),
        ...(toDate ? { toDate: reportDateTime(toDate, true) } : {}),
      }
    : { cohortId: "", trackId: "" };
  const analyticsQuery = useQuery({
    ...instructorQueries.attendanceAnalytics(analyticsFilters),
    enabled: applied && Boolean(selectedTrack),
  });
  const generateMutation = useMutation({
    mutationFn: generateReport,
    onSuccess: (report) => {
      setGenerationToast({
        title:
          report.status === "FAILED"
            ? "Report generation failed"
            : "Report generation started",
        message:
          report.status === "FAILED"
            ? (report.error ?? "Could not generate attendance report.")
            : "Your attendance report is processing.",
        tone: report.status === "FAILED" ? "error" : "success",
      });
      void queryClient.invalidateQueries({
        queryKey: instructorKeys.reports(),
      });
    },
    onError: (error) =>
      setGenerationToast({
        title: "Could not start report generation",
        message:
          error instanceof Error
            ? error.message
            : "Could not generate attendance report.",
        tone: "error",
      }),
  });

  const canApply = Boolean(
    selectedTrack && (!fromDate || !toDate || fromDate <= toDate),
  );

  const handleApply = () => {
    if (!canApply) return;
    setApplied(true);
  };

  const handleGenerate = () => {
    if (!selectedTrack || !canApply || generateMutation.isPending) return;
    generateMutation.mutate({
      type: "ATTENDANCE",
      format: "PDF",
      cohortId: selectedTrack.cohortId,
      trackId: selectedTrack.trackId,
      ...(fromDate ? { fromDate: reportDateTime(fromDate) } : {}),
      ...(toDate ? { toDate: reportDateTime(toDate, true) } : {}),
    });
  };

  const changeFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setApplied(false);
  };

  const attendance = analyticsRows(
    analyticsQuery.data,
    "attendanceTrend",
    "trend",
    "sessions",
    "attendance",
  ).flatMap((row) => {
    const rawDate = analyticsValue(
      row,
      "date",
      "sessionDate",
      "startsAt",
      "scheduledStartAt",
    );
    const rawRate = analyticsRowNumber(
      row,
      "rate",
      "attendanceRate",
      "attendancePercentage",
      "percentage",
    );
    const present = analyticsRowNumber(
      row,
      "presentCount",
      "attendedCount",
      "present",
    );
    const total = analyticsRowNumber(
      row,
      "totalCount",
      "participantCount",
      "total",
    );
    const rate =
      rawRate ?? (present !== null && total ? (present / total) * 100 : null);
    if (typeof rawDate !== "string" || rate === null) return [];
    const date = new Date(rawDate);
    return [
      {
        date: Number.isNaN(date.getTime())
          ? rawDate
          : date.toLocaleDateString("en", { month: "short", day: "numeric" }),
        rate,
      },
    ];
  });
  const attendanceRate = analyticsNumber(
    analyticsQuery.data,
    "attendanceRate",
    "averageAttendanceRate",
    "rate",
  );
  const attendedSessions = analyticsNumber(
    analyticsQuery.data,
    "sessionsAttended",
    "attendedSessions",
    "presentSessions",
  );
  const totalSessions = analyticsNumber(
    analyticsQuery.data,
    "totalSessions",
    "sessionCount",
    "sessions",
    "sessionsHeld",
  );
  const absentStudents = analyticsNumber(
    analyticsQuery.data,
    "absentStudents",
    "studentsAbsent",
    "absentCount",
    "absentStudentCount",
  );
  const trackOptions = tracks.map((item) => ({
    value: item.id,
    label: `${item.track.name} · ${item.cohort?.name ?? "Cohort"}`,
  }));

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
                {selectedTrack
                  ? `${selectedTrack.track.name} · ${selectedTrack.cohort?.name ?? "Assigned cohort"}`
                  : tracksQuery.isLoading
                    ? "Loading assigned tracks…"
                    : "No assigned track"}
              </p>
            </div>
            {applied && (
              <button
                type="button"
                disabled={generateMutation.isPending || !canApply}
                onClick={handleGenerate}
                className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#111528] px-4 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#1a203c] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Plus className="size-4 shrink-0" />
                <span>
                  {generateMutation.isPending ? "Starting…" : "Generate report"}
                </span>
              </button>
            )}
          </div>

          {!applied ? (
            <section className="max-w-3xl space-y-6 pt-2">
              <div className="space-y-5">
                <SelectField
                  label="Track"
                  required
                  placeholder="Select track"
                  value={track || tracks[0]?.id || ""}
                  onChange={changeFilter(setTrack)}
                  options={trackOptions}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <DateField
                    label="From date"
                    optionalLabel="(Optional)"
                    value={fromDate}
                    onChange={changeFilter(setFrom)}
                  />
                  <DateField
                    label="To date"
                    optionalLabel="(Optional)"
                    value={toDate}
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
                <div className="grid gap-4 md:grid-cols-1">
                  <SelectField
                    label="Track"
                    required
                    value={track || tracks[0]?.id || ""}
                    onChange={changeFilter(setTrack)}
                    options={trackOptions}
                  />
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <DateField
                    label="From date"
                    optionalLabel="(Optional)"
                    value={fromDate}
                    onChange={changeFilter(setFrom)}
                  />
                  <DateField
                    label="To date"
                    optionalLabel="(Optional)"
                    value={toDate}
                    onChange={changeFilter(setTo)}
                  />
                </div>
                <div className="mt-4 flex items-center justify-between gap-4">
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

              {tracksQuery.isError || analyticsQuery.isError ? (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
                >
                  {tracksQuery.error instanceof Error
                    ? tracksQuery.error.message
                    : analyticsQuery.error instanceof Error
                      ? analyticsQuery.error.message
                      : "Could not load attendance analytics."}
                </p>
              ) : null}
              {analyticsQuery.isLoading && (
                <p className="rounded-xl border border-neutral-200/70 bg-white p-5 text-sm text-neutral-500">
                  Loading attendance analytics…
                </p>
              )}

              {/* Summary Metric Cards */}
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  {
                    value: attendanceRate === null ? "—" : `${attendanceRate}%`,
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
                      absentStudents === null ? "—" : String(absentStudents),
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
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-neutral-500">
                      {analyticsQuery.data
                        ? "No attendance trend is available for these filters."
                        : "Apply filters to load attendance analytics."}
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
      </main>
      {generationToast && (
        <SuccessToast
          key={`${generationToast.tone}-${generationToast.title}-${generationToast.message}`}
          {...generationToast}
          onDismiss={dismissGenerationToast}
        />
      )}
    </>
  );
}
