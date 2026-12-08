"use client";

import * as React from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  Search,
} from "lucide-react";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { curriculumApis } from "@/features/curriculum/api";
import {
  currentMonth,
  engagementQueries,
  formatRate,
  monthParam,
} from "@/lib/engagement";
import {
  averageStudentGrade,
  attentionStudentsFromEngagement,
  chartDataFromDetail,
  classChartData,
  enrollmentForTrack,
  lessonsFromDetail,
  progressModules,
  progressStudentFromApi,
  summarizeProgressAttendance,
  type AttentionStudent,
  type Lesson,
  type LessonStatus,
  type ProgressChartPoint,
  type ProgressModule,
  type ProgressStudent,
} from "@/lib/instructor-student-progress";
import { instructorQueries } from "@/lib/instructor";

export type { ProgressStudent };

function statusStyle(status: LessonStatus) {
  if (status === "Completed") return "success" as const;
  return "info" as const;
}

function formatProgressDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(/^\d{4}-\d{2}-\d{2}$/.test(value) ? { timeZone: "UTC" } : {}),
  });
}

function formatTrackDateRange(startDate?: string, endDate?: string) {
  const start = formatProgressDate(startDate);
  const end = formatProgressDate(endDate);
  if (start && end) return `${start} – ${end}`;
  if (start) return `Starts ${start}`;
  if (end) return `Ends ${end}`;
  return "Dates unavailable";
}

export type StudentProgressView = "overview" | "lessons" | "attention";

export function StudentProgress({
  view = "overview",
}: {
  view?: StudentProgressView;
}) {
  return (
    <React.Suspense fallback={<ProgressPageFallback view={view} />}>
      <StudentProgressContent view={view} />
    </React.Suspense>
  );
}

function StudentProgressContent({ view }: { view: StudentProgressView }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedStudentId = searchParams.get("student") ?? "";
  const tracksQuery = useQuery({
    ...instructorQueries.myTracks(),
    throwOnError: true,
  });
  const assignedTrack = tracksQuery.data?.[0];
  const engagementMonth = monthParam(currentMonth());
  const engagementQuery = useQuery({
    ...engagementQueries.cohortTrack({
      cohortId: assignedTrack?.cohortId ?? "",
      trackId: assignedTrack?.trackId ?? "",
      month: engagementMonth,
    }),
    enabled: view !== "lessons" && Boolean(assignedTrack),
    throwOnError: true,
  });
  const engagement = engagementQuery.data;
  const trackAttendance = engagement
    ? summarizeProgressAttendance(engagement)
    : undefined;
  const progressQuery = useQuery({
    ...instructorQueries.curriculumProgress({
      cohortId: assignedTrack?.cohortId,
      trackId: assignedTrack?.trackId,
    }),
    enabled: Boolean(assignedTrack),
    throwOnError: true,
  });
  const curriculaQuery = useQuery({
    ...curriculumApis.instructor.queries.list(
      {
        statuses: ["PUBLISHED"],
        trackIds: assignedTrack ? [assignedTrack.trackId] : [],
      },
      assignedTrack?.cohortId,
    ),
    enabled: view === "overview" && Boolean(assignedTrack),
    throwOnError: true,
  });
  const assignmentQueries = useQueries({
    queries:
      view === "overview"
        ? (curriculaQuery.data ?? []).map((curriculum) => ({
            ...curriculumApis.instructor.queries.assignments(curriculum.id),
            throwOnError: true,
          }))
        : [],
  });
  const assignments = assignmentQueries
    .flatMap((query) => query.data ?? [])
    .filter(({ assignment }) => assignment.status === "PUBLISHED");
  const submissionQueries = useQueries({
    queries:
      view === "overview"
        ? assignments.map(({ assignment }) => ({
            ...curriculumApis.instructor.queries.submissions(assignment.id),
            throwOnError: true,
          }))
        : [],
  });
  const submissions = submissionQueries.map((query) => query.data);
  const progressRows = progressQuery.data ?? [];
  const liveStudents = progressRows.map((row) => {
    const enrollment = enrollmentForTrack(
      row,
      assignedTrack?.cohortId ?? "",
      assignedTrack?.trackId ?? "",
    );
    const studentEngagement = engagement?.students.find(
      (item) => item.student.userId === row.userId,
    );
    return progressStudentFromApi(
      row,
      enrollment,
      assignments,
      submissions,
      studentEngagement?.summary,
    );
  });
  const attentionStudents: AttentionStudent[] = engagement
    ? attentionStudentsFromEngagement(engagement, liveStudents)
    : [];
  const selectedRow =
    progressRows.find((student) => student.userId === selectedStudentId) ??
    (view === "lessons" ? progressRows[0] : undefined);
  const detailEnrollment = selectedRow && assignedTrack
    ? enrollmentForTrack(
        selectedRow,
        assignedTrack.cohortId,
        assignedTrack.trackId,
      )
    : undefined;
  const detailQuery = useQuery({
    ...instructorQueries.enrollmentCurriculumProgress(
      detailEnrollment?.enrollmentId ?? "",
    ),
    enabled: view !== "attention" && Boolean(detailEnrollment),
    throwOnError: true,
  });
  const enrollmentStudentQuery = useQuery({
    ...instructorQueries.enrollmentStudent(
      detailEnrollment?.enrollmentId ?? "",
    ),
    enabled: view === "overview" && Boolean(detailEnrollment),
    throwOnError: true,
  });
  const classEnrollments =
    view === "overview" && !selectedRow && assignedTrack
      ? progressRows.flatMap((row) => {
          const enrollment = enrollmentForTrack(
            row,
            assignedTrack.cohortId,
            assignedTrack.trackId,
          );
          return enrollment ? [{ enrollmentId: enrollment.enrollmentId }] : [];
        })
      : [];
  const classProgressQueries = useQueries({
    queries: classEnrollments.map(({ enrollmentId }) => ({
      ...instructorQueries.enrollmentCurriculumProgress(enrollmentId),
      throwOnError: true,
    })),
  });
  const classDetails = classProgressQueries.map((query) => query.data);
  const selectedBase = liveStudents.find(
    (student) => student.id === selectedStudentId,
  );
  const selectedStudent =
    selectedBase && view !== "attention"
      ? {
          ...selectedBase,
          modules: progressModules([detailQuery.data]),
        }
      : selectedBase;
  const lessonStudent =
    selectedStudent ??
    (view === "lessons" ? liveStudents[0] : undefined);
  const lessonData = lessonsFromDetail(detailQuery.data);
  const chartData = selectedRow
    ? chartDataFromDetail(detailQuery.data)
    : classChartData(classDetails);
  const overviewModules = selectedRow
    ? progressModules([detailQuery.data])
    : progressModules(classDetails);
  const rowsWithProgress = progressRows.filter(
    (student) => student.percentage !== null,
  );
  const averageProgress =
    rowsWithProgress.length > 0
      ? Math.round(
          rowsWithProgress.reduce(
            (total, student) => total + (student.percentage ?? 0),
            0,
          ) / rowsWithProgress.length,
        )
      : null;
  const averageGrade = averageStudentGrade(liveStudents);

  function openStudent(studentId?: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (studentId) params.set("student", studentId);
    else params.delete("student");
    const query = params.toString();
    router.push(
      `/instructor/student-progress${query ? `?${query}` : ""}`,
      { scroll: false },
    );
  }

  const tracksPending = tracksQuery.isPending;
  const progressPending =
    Boolean(assignedTrack) && progressQuery.isPending;
  const assignmentGradePending =
    view === "overview" &&
    (curriculaQuery.isPending ||
      assignmentQueries.some((query) => query.isPending) ||
      submissionQueries.some((query) => query.isPending));
  const engagementPending =
    view !== "lessons" &&
    Boolean(assignedTrack) &&
    engagementQuery.isPending;
  const detailPending =
    view !== "attention" &&
    Boolean(detailEnrollment) &&
    detailQuery.isPending;
  const enrollmentStudentPending =
    view === "overview" &&
    Boolean(detailEnrollment) &&
    enrollmentStudentQuery.isPending;
  const classProgressPending = classProgressQueries.some(
    (query) => query.isPending,
  );
  if (
    tracksPending ||
    progressPending ||
    assignmentGradePending ||
    engagementPending ||
    detailPending ||
    enrollmentStudentPending ||
    classProgressPending
  ) {
    return <ProgressPageFallback view={view} />;
  }

  if (!assignedTrack) {
    return (
      <>
        <InstructorNavbar
          breadcrumb={[
            "Insights",
            { label: "Student Progress", href: "/instructor/student-progress" },
          ]}
        />
        <main className="flex-1 bg-neutral-50 p-6">
          <p className="text-sm text-neutral-500">
            No assigned cohort and track are available.
          </p>
        </main>
      </>
    );
  }

  const selectedCrumb = selectedStudent
    ? [{ label: selectedStudent.name, href: `/instructor/student-progress?student=${selectedStudent.id}` }]
    : [];
  const breadcrumb = [
    "Insights",
    { label: "Student Progress", href: "/instructor/student-progress" },
    ...selectedCrumb,
  ];

  return (
    <>
      <InstructorNavbar breadcrumb={breadcrumb} />
      {view === "lessons" ? (
        lessonStudent ? (
          <LessonsPage
            student={lessonStudent}
            lessons={lessonData}
            trackName={assignedTrack.track.name}
          />
        ) : (
          <main className="flex min-w-0 flex-1 flex-col gap-5 bg-neutral-50 p-4 sm:p-6 lg:p-8">
            <h1 className="text-2xl font-semibold text-neutral-900">Lessons</h1>
            <p className="text-sm text-neutral-500">No students are enrolled in this track.</p>
          </main>
        )
      ) : view === "attention" ? (
        <AttentionPage
          students={attentionStudents}
          trackName={assignedTrack.track.name}
          onOpenStudent={(student) =>
            router.push(`/instructor/student-progress?student=${student.id}`)
          }
        />
      ) : (
        <StudentProgressOverview
          student={selectedStudent}
          studentOptions={liveStudents}
          modules={overviewModules}
          chartData={chartData}
          averageProgress={averageProgress}
          averageGrade={averageGrade}
          attendanceRate={trackAttendance?.rate}
          attentionStudents={attentionStudents}
          attendanceDetail={trackAttendance?.detail}
          onSelectStudent={(studentId) => openStudent(studentId || undefined)}
          onSeeLessons={() =>
            router.push(
              `/instructor/student-progress/lessons?student=${(selectedStudent ?? liveStudents[0])?.id ?? ""}`,
            )
          }
          onViewAll={() => router.push("/instructor/student-progress/attention")}
          trackName={assignedTrack.track.name}
          trackSummary={`${progressRows.length} students · ${overviewModules.length} modules · ${formatTrackDateRange(
            assignedTrack?.cohort?.startDate,
            assignedTrack?.cohort?.endDate,
          )}`}
          studentJoinedAt={
            enrollmentStudentQuery.data?.enrollment.enrolledAt
          }
        />
      )}
    </>
  );
}

export function StudentProgressOverview({
  student,
  studentOptions,
  modules: moduleData,
  chartData,
  averageProgress,
  averageGrade,
  attendanceRate,
  attendanceDetail: trackAttendanceDetail,
  attentionStudents: engagementAttentionStudents,
  onSelectStudent,
  onSeeLessons,
  onViewAll,
  trackName,
  trackSummary,
  studentJoinedAt,
  showHeader = true,
  className = "flex min-w-0 flex-1 flex-col gap-6 bg-neutral-50 p-4 sm:p-6 lg:p-8",
}: {
  student?: ProgressStudent;
  studentOptions?: ProgressStudent[];
  modules?: ProgressModule[];
  chartData?: ProgressChartPoint[];
  averageProgress?: number | null;
  averageGrade?: number | null;
  attendanceRate?: number | null;
  attendanceDetail?: string;
  attentionStudents?: AttentionStudent[];
  onSelectStudent?: (id: string) => void;
  onSeeLessons?: () => void;
  onViewAll?: () => void;
  trackName?: string;
  trackSummary?: string;
  studentJoinedAt?: string;
  showHeader?: boolean;
  className?: string;
}) {
  const joinedDate = formatProgressDate(studentJoinedAt);
  const displayTrackName = trackName ?? "Track unavailable";
  const modules = student?.modules ?? moduleData ?? [];
  const attentionDataAvailable = engagementAttentionStudents !== undefined;
  const attentionList = engagementAttentionStudents ?? [];
  const progressValue = student ? student.progress : averageProgress;
  const gradeValue = student ? student.grade : averageGrade;
  const attendanceValue = student ? student.attendance : attendanceRate;

  return (
    <main className={className}>
      {showHeader && (
        <header>
          <h1 className="text-2xl font-semibold text-neutral-900">
            {student?.name ?? displayTrackName}
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            {student
              ? `Individual student · ${displayTrackName} · ${
                  joinedDate
                    ? `Joined ${joinedDate}`
                    : "Join date unavailable"
                }`
              : trackSummary ?? "Track summary unavailable"}
          </p>
        </header>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          value={progressValue == null ? "--" : `${progressValue}%`}
          label={student ? "Overall progress" : "Average progress"}
          detail="Progress trend unavailable"
        />
        <MetricCard
          value={gradeValue == null ? "--" : `${gradeValue}%`}
          label={student ? "Course grade" : "Average grade"}
          detail={
            student
              ? "Equal-weighted assignment average"
              : "Average across students with grades"
          }
        />
        <MetricCard
          value={formatRate(attendanceValue)}
          label="Attendance"
          detail={
            student?.attendanceDetail ??
            trackAttendanceDetail ??
            "Attendance data unavailable"
          }
        />
        <MetricCard
          value={
            student
              ? "--"
              : attentionDataAvailable
                ? `${attentionList.length}`
                : "--"
          }
          label={student ? "Overdue lessons" : "Students at risk"}
          detail={
            student
              ? "Lesson deadlines unavailable"
              : attentionDataAvailable
                ? "Engagement below 50% this month"
                : "Engagement data unavailable"
          }
          alert
        />
      </div>

      <section className="rounded-2xl bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-neutral-900">
            Lesson completion
          </h2>
          {onSelectStudent ? (
            <StudentPicker
              selected={student}
              options={studentOptions ?? []}
              onSelect={onSelectStudent}
            />
          ) : (
            <span className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs text-neutral-600">
              Whole track
            </span>
          )}
        </div>
        <ProgressChart data={chartData} />
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-neutral-900">
              Progress by module
            </h2>
            <Button
              variant="secondary"
              size="sm"
              className="border-neutral-200 text-xs text-neutral-800"
              onClick={onSeeLessons}
            >
              See lessons
            </Button>
          </div>
          <div className="flex flex-col gap-5">
            {modules.map((module) => (
              <div
                key={module.id}
                className="grid grid-cols-[minmax(96px,1fr)_minmax(80px,1.3fr)_36px] items-center gap-3 text-xs"
              >
                <span className="truncate text-neutral-600">{module.name}</span>
                <div
                  role="progressbar"
                  aria-label={`${module.name} progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={module.percentage ?? undefined}
                  className="h-1.5 overflow-hidden rounded-full bg-indigo-50"
                >
                  {module.percentage !== null && (
                    <div
                      className="h-full rounded-full bg-indigo-950"
                      style={{ width: `${module.percentage}%` }}
                    />
                  )}
                </div>
                <span className="text-right font-medium text-neutral-800">
                  {module.percentage === null ? "--" : `${module.percentage}%`}
                </span>
              </div>
            ))}
            {modules.length === 0 && (
              <p className="py-6 text-center text-xs text-neutral-500">
                Module progress unavailable.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-neutral-900">
                Needs attention
              </h2>
              <Badge variant="light" status="error" size="sm">
                {attentionDataAvailable ? attentionList.length : "--"}
              </Badge>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="border-neutral-200 text-xs text-neutral-800"
              onClick={onViewAll}
            >
              View all
            </Button>
          </div>
          <div className="divide-y divide-neutral-100">
            {attentionList.map((person) => (
              <div
                key={person.id}
                className="flex items-center gap-3 py-3 first:pt-2 last:pb-0"
              >
                <PersonAvatar name={person.name} size={32} />
                <button
                  type="button"
                  onClick={() => onSelectStudent?.(person.id)}
                  disabled={!onSelectStudent}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate text-xs font-medium text-neutral-900">
                    {person.name}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-neutral-500">
                    {person.riskReason}
                  </span>
                </button>
                <Button
                  variant="secondary"
                  size="sm"
                  nativeButton={false}
                  render={<a href={`mailto:${person.email}`} />}
                  className="border-neutral-200 text-[11px] text-neutral-800"
                >
                  Send an email
                </Button>
              </div>
            ))}
            {attentionList.length === 0 && (
              <p className="py-6 text-center text-xs text-neutral-500">
                {attentionDataAvailable
                  ? "No students are below 50% engagement this month."
                  : "Engagement data unavailable."}
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function MetricCard({
  value,
  label,
  detail,
  alert = false,
}: {
  value: string;
  label: string;
  detail: string;
  alert?: boolean;
}) {
  return (
    <section className="rounded-xl bg-white px-4 py-4 shadow-xs sm:px-5">
      <p className={`text-2xl font-semibold ${alert ? "text-red-600" : "text-neutral-900"}`}>
        {value}
      </p>
      <p className="mt-0.5 text-xs text-neutral-500">{label}</p>
      <p className="mt-1 text-[11px] text-neutral-500">
        {detail}
      </p>
    </section>
  );
}

function ProgressChart({ data }: { data?: ProgressChartPoint[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-48 w-full items-center justify-center text-xs text-neutral-500 sm:h-56">
        Lesson progress unavailable.
      </div>
    );
  }

  return (
    <div className="h-48 w-full sm:h-56" aria-label="Lesson completion percentage">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="progressFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7274e8" stopOpacity={0.1} />
              <stop offset="100%" stopColor="#7274e8" stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#e5e7eb" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#64748b", fontSize: 10 }}
            interval={0}
            dy={8}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickFormatter={(value: number) => `${value}%`}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#64748b", fontSize: 10 }}
            width={34}
          />
          <Tooltip
            formatter={(value) => [`${value}%`, "Progress"]}
            contentStyle={{
              borderRadius: 8,
              border: "1px solid #e5e7eb",
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="progress"
            stroke="#171744"
            strokeWidth={1.5}
            fill="url(#progressFill)"
            activeDot={{ r: 3 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function StudentPicker({
  selected,
  options,
  onSelect,
}: {
  selected?: ProgressStudent;
  options: ProgressStudent[];
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const filteredOptions = options.filter((student) =>
    `${student.name} ${student.email}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-8 min-w-28 items-center justify-between gap-2 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs text-neutral-600 hover:bg-neutral-50"
      >
        <span className="max-w-32 truncate">{selected?.name ?? "Whole track"}</span>
        <ChevronDown className="size-3.5" />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-1.5 w-56 rounded-lg border border-neutral-200 bg-white p-1.5 shadow-lg">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-neutral-400" />
            <Input
              aria-label="Search students"
              autoFocus
              leadingIcon={null}
              size="small"
              placeholder="Search students"
              value={search}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                setSearch(event.target.value)
              }
              className="pl-7"
            />
          </div>
          <div className="mt-1 max-h-52 overflow-y-auto" role="listbox">
            <button
              type="button"
              role="option"
              aria-selected={!selected}
              onClick={() => {
                onSelect("");
                setOpen(false);
                setSearch("");
              }}
              className="w-full rounded-md px-2 py-2 text-left text-xs text-neutral-700 hover:bg-neutral-100"
            >
              Whole track
            </button>
            {filteredOptions.map((student) => (
              <button
                key={student.id}
                type="button"
                role="option"
                aria-selected={selected?.id === student.id}
                onClick={() => {
                  onSelect(student.id);
                  setOpen(false);
                  setSearch("");
                }}
                className="w-full rounded-md px-2 py-2 text-left text-xs text-neutral-700 hover:bg-indigo-50"
              >
                {student.name}
              </button>
            ))}
            {filteredOptions.length === 0 && (
              <p className="px-2 py-3 text-xs text-neutral-500">
                No students found.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function LessonsPage({
  student,
  lessons,
  trackName,
}: {
  student: ProgressStudent;
  lessons: Lesson[];
  trackName: string;
}) {
  const [moduleFilter, setModuleFilter] = React.useState("All modules");
  const [statusFilter, setStatusFilter] = React.useState("Any status");
  const moduleNames = Array.from(new Set(lessons.map((lesson) => lesson.module)));
  const completedLessons = lessons.filter(
    (lesson) => lesson.status === "Completed",
  ).length;
  const filtered = lessons.filter(
    (lesson) =>
      (moduleFilter === "All modules" || lesson.module === moduleFilter) &&
      (statusFilter === "Any status" || lesson.status === statusFilter),
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-5 bg-neutral-50 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Lessons</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {student.name} · {trackName}
        </p>
      </div>

      <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-4 border-b border-neutral-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">All lessons</h2>
            <p className="mt-1 text-xs text-neutral-500">
              {lessons.length} lessons · {completedLessons} completed
            </p>
          </div>
          <div className="flex gap-2">
            <select
              aria-label="Filter by module"
              value={moduleFilter}
              onChange={(event) => setModuleFilter(event.target.value)}
              className="h-9 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs text-neutral-700 outline-none focus:border-indigo-500"
            >
              <option>All modules</option>
              {moduleNames.map((module) => (
                <option key={module}>{module}</option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-9 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs text-neutral-700 outline-none focus:border-indigo-500"
            >
              <option>Any status</option>
              <option>Completed</option>
              <option>Incomplete</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-neutral-100">
          {filtered.map((lesson) => (
            <div
              key={lesson.id}
              className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-3.5"
            >
              <div className="min-w-0">
                <p className="text-[11px] text-neutral-500">{lesson.module}</p>
                <p className="mt-0.5 truncate text-sm font-medium text-neutral-900">
                  {lesson.title}
                </p>
              </div>
              <span className="hidden text-xs text-neutral-500 sm:block">
                {lesson.date}
              </span>
              <Badge variant="light" status={statusStyle(lesson.status)} size="sm">
                {lesson.status}
              </Badge>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="py-10 text-center text-sm text-neutral-500">
              No lessons match these filters.
            </p>
          )}
        </div>
        <p className="pt-4 text-xs text-neutral-500">
          Showing {filtered.length} of {lessons.length} lessons
        </p>
      </section>
    </main>
  );
}

function AttentionPage({
  students,
  trackName,
  onOpenStudent,
}: {
  students: AttentionStudent[];
  trackName: string;
  onOpenStudent: (student: AttentionStudent) => void;
}) {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-5 bg-neutral-50 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">
          Students needing attention
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          {students.length} students below 50% engagement this month across{" "}
          {trackName}
        </p>
      </div>

      <section className="min-h-[420px] rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-neutral-900">
            At-risk students
          </h2>
          <span className="text-xs text-neutral-500">{students.length} students</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="bg-neutral-50 text-[10px] uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="rounded-l-lg px-3 py-3 font-medium">Student</th>
                <th className="px-3 py-3 font-medium">Progress</th>
                <th className="px-3 py-3 font-medium">Reason</th>
                <th className="rounded-r-lg px-3 py-3 text-right font-medium">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {students.map((student) => (
                <tr key={student.id}>
                  <td className="px-3 py-4">
                    <button
                      type="button"
                      onClick={() => onOpenStudent(student)}
                      className="flex items-center gap-3 text-left"
                    >
                      <PersonAvatar name={student.name} size={32} />
                      <span>
                        <span className="block font-medium text-neutral-900">
                          {student.name}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-neutral-500">
                          {trackName}
                        </span>
                      </span>
                    </button>
                  </td>
                  <td className="px-3 py-4 font-medium text-neutral-900">
                    {student.progress === null
                      ? "--"
                      : `${student.progress}%`}
                  </td>
                  <td className="px-3 py-4 text-neutral-500">{student.riskReason}</td>
                  <td className="px-3 py-4 text-right">
                    <Button
                      variant="secondary"
                      size="sm"
                      nativeButton={false}
                      render={<a href={`mailto:${student.email}`} />}
                      className="border-neutral-200 text-[11px] text-neutral-800"
                    >
                      Send an email
                    </Button>
                  </td>
                </tr>
              ))}
              {students.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-3 py-8 text-center text-neutral-500"
                  >
                    No students are below 50% engagement this month.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-8 text-xs text-neutral-500">
          Showing all {students.length} students below the engagement threshold
        </p>
      </section>
    </main>
  );
}

function ProgressPageFallback({ view }: { view: StudentProgressView }) {
  const title =
    view === "lessons"
      ? "Lessons"
      : view === "attention"
        ? "Students needing attention"
        : "Student Progress";
  return (
    <>
      <InstructorNavbar
        breadcrumb={[
          "Insights",
          { label: "Student Progress", href: "/instructor/student-progress" },
          ...(view === "overview" ? [] : [title]),
        ]}
      />
      <main className="flex-1 bg-neutral-50 p-6">
        <div className="h-8 w-56 animate-pulse rounded bg-neutral-200" />
        <div className="mt-6 h-32 animate-pulse rounded-2xl bg-neutral-200" />
      </main>
    </>
  );
}
