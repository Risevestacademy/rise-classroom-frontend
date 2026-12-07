"use client";

import Link from "next/link";
import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  useQueries,
} from "@tanstack/react-query";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { Button, buttonVariants } from "@/components/ui/button";
import { curriculumApis } from "@/features/curriculum/api";
import {
  generateReport,
  instructorQueries,
  instructorKeys,
  type ReportFormat,
  type ReportRecord,
} from "@/lib/instructor";
import { cn } from "@/lib/utils";

type ReportType = "ASSESSMENT" | "ATTENDANCE" | "COMBINED";
const formatOptions: ReportFormat[] = ["PDF", "CSV", "XLSX"];

function SelectField({
  label,
  optionalLabel,
  value,
  onChange,
  options,
  required = false,
}: {
  label: string;
  optionalLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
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
      <span className="relative">
        <select
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full appearance-none rounded-lg border border-neutral-200/90 bg-white px-3.5 pr-9 text-sm font-normal text-neutral-800 shadow-2xs outline-none transition-colors focus:border-neutral-400"
        >
          <option value="">Select {label.toLowerCase()}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-neutral-500" />
      </span>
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
        className="h-11 rounded-lg border border-neutral-200/90 bg-white px-3.5 text-sm font-normal text-neutral-700 shadow-2xs outline-none transition-colors focus:border-neutral-400"
      />
    </label>
  );
}

function formatSummaryDate(date: string) {
  if (!date) return "";
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function reportDateTime(date: string, endOfDay = false) {
  if (!date) return undefined;
  return new Date(
    `${date}T${endOfDay ? "23:59:59.999" : "00:00:00"}`,
  ).toISOString();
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

export default function GenerateReportPage() {
  const queryClient = useQueryClient();
  const tracksQuery = useQuery(instructorQueries.myTracks());
  const tracks = tracksQuery.data ?? [];
  const [step, setStep] = React.useState(1);
  const [type, setType] = React.useState<ReportType | "">("");
  const [track, setTrack] = React.useState("");
  const [assessment, setAssessment] = React.useState("");
  const [format, setFormat] = React.useState<ReportFormat | "">("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [generatedReport, setGeneratedReport] =
    React.useState<ReportRecord | null>(null);
  const [errorMessage, setErrorMessage] = React.useState("");

  const selectedTrack = tracks.find((item) => item.id === track) ?? tracks[0];
  const today = localDateInputValue(new Date());
  const trackStartDate = dateInputValue(selectedTrack?.cohort?.startDate);
  const trackEndDate = dateInputValue(selectedTrack?.cohort?.endDate);
  const defaultToDate =
    trackEndDate && trackEndDate < today ? trackEndDate : today;
  const fromDate = from || trackStartDate;
  const toDate = to || defaultToDate;
  const curriculaQuery = useQuery({
    ...curriculumApis.instructor.queries.list(
      { statuses: [], trackIds: selectedTrack ? [selectedTrack.trackId] : [] },
      selectedTrack?.cohortId,
    ),
    enabled: Boolean(selectedTrack),
  });
  const assignmentQueries = useQueries({
    queries: (curriculaQuery.data ?? []).map((curriculum) =>
      curriculumApis.instructor.queries.assignments(curriculum.id),
    ),
  });
  const assignments = assignmentQueries.flatMap((query) => query.data ?? []);
  const reportQuery = useQuery({
    ...instructorQueries.reportDetail(generatedReport?.id ?? ""),
    enabled: Boolean(generatedReport?.id),
  });
  const generateMutation = useMutation({
    mutationFn: generateReport,
    onSuccess: (report) => {
      setGeneratedReport(report);
      setErrorMessage("");
      void queryClient.invalidateQueries({
        queryKey: instructorKeys.reports(),
      });
    },
    onError: (error) =>
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not start report generation.",
      ),
  });

  const needsAssessment = type === "ASSESSMENT" || type === "COMBINED";
  const canContinue = Boolean(
    type &&
    selectedTrack &&
    format &&
    (!needsAssessment || assessment) &&
    (!fromDate || !toDate || fromDate <= toDate),
  );

  const resetWizard = () => {
    setGeneratedReport(null);
    setStep(1);
    setType("");
    setAssessment("");
    setFormat("");
    setFrom("");
    setTo("");
    setErrorMessage("");
  };

  const formattedPeriod =
    fromDate || toDate
      ? `${formatSummaryDate(fromDate) || "Start"} – ${formatSummaryDate(toDate) || "Today"}`
      : "All dates";

  const summaryRows: [string, string][] = [
    [
      "Report type",
      type === "COMBINED"
        ? "Combined"
        : type === "ASSESSMENT"
          ? "Assessment"
          : "Attendance",
    ],
    ["Track", selectedTrack?.track.name ?? ""],
    ...(needsAssessment
      ? ([
          [
            "Assessment",
            assignments.find((item) => item.assignment.id === assessment)
              ?.assignment.title ?? "",
          ],
        ] as [string, string][])
      : []),
    ["Reporting period", formattedPeriod],
    ...(type === "ATTENDANCE"
      ? ([["Sessions included", "TRACK_MEETING sessions"]] as [
          string,
          string,
        ][])
      : []),
    ["Export format", format],
  ];

  if (generatedReport) {
    const reportStatus = reportQuery.data?.status ?? generatedReport.status;
    return (
      <>
        <InstructorNavbar
          breadcrumb={[
            "Insights",
            { label: "Reports", href: "/instructor/reports" },
            "Generate report",
          ]}
        />
        <main className="min-h-[calc(100vh-4rem)] bg-neutral-50/70 px-4 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                  {reportStatus === "READY"
                    ? "Report generated"
                    : reportStatus === "FAILED"
                      ? "Report generation failed"
                      : "Report generation started"}
                </h1>
                <p className="mt-1 text-xs text-neutral-500">
                  {reportStatus === "PROCESSING"
                    ? "Your export is being prepared. This page will update when it is ready."
                    : reportStatus === "FAILED"
                      ? (reportQuery.data?.error ??
                        "The report could not be generated.")
                      : "Your report is ready to view or download."}
                </p>
              </div>
              <span className="shrink-0 rounded-lg border border-neutral-200/80 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs">
                Step 3 of 3
              </span>
            </div>

            <section className="flex min-h-[430px] flex-col items-center justify-center rounded-2xl border border-neutral-200/70 bg-white px-6 py-12 text-center shadow-2xs">
              <div className="flex size-20 items-center justify-center rounded-full bg-emerald-50/80">
                <span className="flex size-16 items-center justify-center rounded-full bg-[#111528] text-white">
                  <Check className="size-10 stroke-[2.25]" />
                </span>
              </div>
              <h2 className="mt-5 text-2xl font-semibold tracking-tight text-neutral-900">
                {reportStatus === "READY"
                  ? "Your report is ready"
                  : reportStatus === "FAILED"
                    ? "Report generation failed"
                    : "Report queued"}
              </h2>
              <p className="mt-2 max-w-md text-xs leading-5 text-neutral-500">
                {reportStatus === "PROCESSING"
                  ? "The export is processing in the background. You can follow its status in report history."
                  : reportStatus === "FAILED"
                    ? (reportQuery.data?.error ??
                      "Try again from report history.")
                    : "Your report has finished generating and is ready to view or download."}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button
                  type="button"
                  onClick={resetWizard}
                  className="h-10 rounded-lg bg-[#111528] px-4 text-xs font-medium text-white shadow-xs hover:bg-[#1a203c]"
                >
                  Generate another report
                </Button>
                {reportStatus === "READY" && (
                  <Link
                    href={`/instructor/reports/view?id=${encodeURIComponent(generatedReport.id)}`}
                    className={cn(
                      buttonVariants({ variant: "secondary" }),
                      "h-10 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50",
                    )}
                  >
                    View report
                  </Link>
                )}
                {reportStatus !== "READY" && (
                  <Link
                    href="/instructor/reports/history"
                    className={cn(
                      buttonVariants({ variant: "secondary" }),
                      "h-10 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50",
                    )}
                  >
                    Report history
                  </Link>
                )}
              </div>
            </section>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <InstructorNavbar
        breadcrumb={[
          "Insights",
          { label: "Reports", href: "/instructor/reports" },
          "Generate report",
        ]}
      />
      <main className="min-h-[calc(100vh-4rem)] bg-neutral-50/70 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                {step === 1
                  ? "Generate report"
                  : step === 2
                    ? `Generate ${
                        type === "COMBINED" ? "combined" : type?.toLowerCase()
                      } report`
                    : "Review"}
              </h1>
              <p className="mt-1 text-xs text-neutral-500">
                {step === 1
                  ? "Create a downloadable report from your selected data."
                  : step === 2
                    ? "Select parameters"
                    : "Review and generate"}
              </p>
            </div>
            <span className="shrink-0 rounded-lg border border-neutral-200/80 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-2xs">
              Step {step} of 3
            </span>
          </div>

          {/* Step 1: Report Type */}
          {step === 1 && (
            <div className="max-w-5xl space-y-4">
              <div className="space-y-3.5">
                {(
                  [
                    [
                      "ASSESSMENT",
                      "Assessment report",
                      "Scores, submissions and overall performance.",
                    ],
                    [
                      "ATTENDANCE",
                      "Attendance report",
                      "Session records and attendance history.",
                    ],
                    [
                      "COMBINED",
                      "Combined report",
                      "A combination of the assessment and attendance report",
                    ],
                  ] as const
                ).map(([choice, title, description]) => {
                  const selected = type === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setType(choice)}
                      className={cn(
                        "flex w-full items-center justify-between gap-4 rounded-xl border bg-white px-5 py-4 text-left transition-all",
                        selected
                          ? "border-neutral-200/80 shadow-xs"
                          : "border-neutral-200/80 hover:border-neutral-300",
                      )}
                    >
                      <span>
                        <span className="block text-[15px] font-semibold text-neutral-900">
                          {title}
                        </span>
                        <span className="mt-1 block text-xs text-neutral-500">
                          {description}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                          selected
                            ? "border-[#111528] bg-[#111528]"
                            : "border-neutral-300 bg-white",
                        )}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end pt-3">
                <Button
                  type="button"
                  disabled={!type}
                  onClick={() => setStep(2)}
                  className="h-10 rounded-lg bg-[#111528] px-6 text-xs font-medium text-white shadow-xs hover:bg-[#1a203c] disabled:bg-[#c5c9f7] disabled:text-white disabled:opacity-100"
                >
                  Continue
                </Button>
              </div>
              {tracksQuery.isError || curriculaQuery.isError ? (
                <p role="alert" className="text-sm text-red-600">
                  {tracksQuery.error instanceof Error
                    ? tracksQuery.error.message
                    : curriculaQuery.error instanceof Error
                      ? curriculaQuery.error.message
                      : "Could not load report options."}
                </p>
              ) : null}
            </div>
          )}

          {/* Step 2: Parameters */}
          {step === 2 && (
            <section className="max-w-4xl space-y-5 pt-1">
              <SelectField
                label="Track"
                required
                value={track || tracks[0]?.id || ""}
                onChange={(value) => {
                  setTrack(value);
                  setAssessment("");
                }}
                options={tracks.map((item) => ({
                  value: item.id,
                  label: `${item.track.name} · ${item.cohort?.name ?? "Cohort"}`,
                }))}
              />

              {needsAssessment && (
                <SelectField
                  label="Assessment"
                  required
                  value={assessment}
                  onChange={setAssessment}
                  options={assignments.map(({ assignment }) => ({
                    value: assignment.id,
                    label: assignment.title,
                  }))}
                />
              )}

              <SelectField
                label="Export format"
                required
                value={format}
                onChange={(value) =>
                  setFormat(
                    formatOptions.find((option) => option === value) ?? "",
                  )
                }
                options={formatOptions.map((item) => ({
                  value: item,
                  label: item,
                }))}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <DateField
                  label="From date"
                  optionalLabel="(Optional)"
                  value={fromDate}
                  onChange={setFrom}
                />
                <DateField
                  label="To date"
                  optionalLabel="(Optional)"
                  value={toDate}
                  onChange={setTo}
                />
              </div>

              <div className="flex flex-col-reverse justify-end gap-3 pt-3 sm:flex-row">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setStep(1)}
                  className="h-10 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50"
                >
                  Back
                </Button>
                <Button
                  type="button"
                  disabled={!canContinue || curriculaQuery.isLoading}
                  onClick={() => setStep(3)}
                  className="h-10 rounded-lg bg-[#111528] px-5 text-xs font-medium text-white shadow-xs hover:bg-[#1a203c] disabled:bg-[#c5c9f7] disabled:text-white disabled:opacity-100"
                >
                  Continue
                </Button>
              </div>
            </section>
          )}

          {/* Step 3: Review */}
          {step === 3 && (
            <section className="max-w-5xl rounded-2xl border border-neutral-200/70 bg-white p-6 shadow-2xs sm:p-7">
              <h2 className="text-[15px] font-semibold text-neutral-900">
                Report Summary
              </h2>
              <div className="mt-4 divide-y divide-neutral-100 border-y border-neutral-100">
                {summaryRows.map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-4 py-3.5 text-xs sm:text-sm"
                  >
                    <span className="text-neutral-600">{label}</span>
                    <span className="text-right font-medium text-neutral-800">
                      {value}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-col-reverse justify-end gap-3 sm:flex-row">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setStep(2)}
                  className="h-10 rounded-lg border border-neutral-200/80 bg-white px-4 text-xs font-medium text-neutral-800 shadow-2xs hover:bg-neutral-50"
                >
                  Back to review
                </Button>
                <Button
                  type="button"
                  disabled={generateMutation.isPending}
                  onClick={() => {
                    if (!selectedTrack || !type || !format) return;
                    generateMutation.mutate({
                      type,
                      format,
                      cohortId: selectedTrack.cohortId,
                      trackId: selectedTrack.trackId,
                      ...(assessment ? { assignmentId: assessment } : {}),
                      ...(fromDate
                        ? { fromDate: reportDateTime(fromDate) }
                        : {}),
                      ...(toDate
                        ? { toDate: reportDateTime(toDate, true) }
                        : {}),
                    });
                  }}
                  className="h-10 rounded-lg bg-[#111528] px-5 text-xs font-medium text-white shadow-xs hover:bg-[#1a203c]"
                >
                  {generateMutation.isPending ? "Starting…" : "Generate report"}
                </Button>
              </div>
              {errorMessage && (
                <p role="alert" className="mt-4 text-sm text-red-600">
                  {errorMessage}
                </p>
              )}
            </section>
          )}
        </div>
      </main>
    </>
  );
}
