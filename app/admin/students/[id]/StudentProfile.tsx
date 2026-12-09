"use client";

import * as React from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Code, PenLine, Smartphone } from "lucide-react";
import { UserMoreActions } from "@/components/student-profile/UserMoreAction";
import {
  Calendar03,
  Call02,
  File01,
  Location01,
  Mail02,
  Search01,
  UserCircle,
} from "@/assets/icons";
import { cn } from "@/lib/utils";
import { AdminTopNav } from "@/components/AdminTopNav";
import { CohortEmptyState } from "@/components/cohorts/CohortEmptyState";
import { CohortTabs } from "@/components/cohorts/CohortTabs";
import { PersonAvatar } from "@/components/PersonAvatar";
import { AddNoteDialog } from "@/components/student-profile/AddNoteDialog";
import { AssignmentsTab } from "@/components/student-profile/AssignmentsTab";
import { AttendanceTab, attendanceDay } from "@/components/student-profile/AttendanceTab";
import { ControlTowerTab } from "@/components/student-profile/ControlTowerTab";
import { MentorshipTab } from "@/components/student-profile/MentorshipTab";
import { NotesTab } from "@/components/student-profile/NotesTab";
import {
  enrollmentNoteQueries,
  formatNoteDate,
  noteErrorMessage,
  parseNoteBody,
} from "@/lib/enrollment-notes";
import { ProgressTab } from "@/components/student-profile/ProgressTab";
import {
  AssignmentsTabSkeleton,
  AttendanceTabSkeleton,
  ControlTowerTabSkeleton,
  MentorshipTabSkeleton,
  NotesTabSkeleton,
  ProfileSummarySkeleton,
  ProgressTabSkeleton,
  StudentOverviewSkeleton,
} from "@/components/student-profile/skeletons";
import {
  AttendanceGrid,
  BrandBadge,
  Card,
  CardHeader,
  CardSelect,
  DetailItem,
  GroupLabel,
  IconBox,
  MessageButton,
  ProgressBar,
  attendanceCell,
  attendanceLabels,
} from "@/components/student-profile/shared";
import { HealthCard } from "@/components/student-profile/HealthCard";
import { Button } from "@/components/ui/button";
import { CircularProgress } from "@/components/ui/circular-progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import {
  addMonths,
  currentMonth,
  engagementQuery,
  formatRate,
  monthLabel,
  monthParam,
  sessionRate,
} from "@/lib/engagement";
import {
  adminQueries,
  assignmentsFor,
  nameWithDisplayName,
  type AdminUser,
} from "@/lib/admin";
import {
  lessonCount,
  useMentorJobTitle,
  useMentorshipSessions,
  useStudentDeadlines,
  useStudentProgress,
  useStudentSessions,
} from "@/lib/student-profile";
import { UpcomingSessionsCard } from "@/components/MentorOverviewCards";
import { useTabParam } from "@/lib/use-tab-param";
import { getStudentStatus } from "../student-display";

const tabs = [
  { value: "overview", label: "Overview" },
  { value: "progress", label: "Progress" },
  { value: "control-tower", label: "Control Tower" },
  // Hidden until the API has an activity feed.
  // { value: "activity", label: "Activity" },
  { value: "attendance", label: "Attendance" },
  { value: "assignments", label: "Assignments" },
  { value: "mentorship", label: "Mentorship" },
  { value: "notes", label: "Notes" },
] as const;

type Tab = (typeof tabs)[number]["value"];

const toneOrder = ["brand", "info", "success", "accent"] as const;

const moduleTones = {
  brand: {
    icon: PenLine,
    box: "bg-surface-brand text-icon-brand",
    bar: "bg-interactive-primary-default",
  },
  info: {
    icon: Code,
    box: "bg-surface-info-badge text-icon-info",
    bar: "bg-icon-info",
  },
  success: {
    icon: Search01,
    box: "bg-surface-success-badge text-icon-success",
    bar: "bg-[#960b93]",
  },
  accent: {
    icon: Smartphone,
    box: "bg-[#fdeafc] text-[#960b93]",
    bar: "bg-[#960b93]",
  },
} as const;

const deadlineTones = {
  error: { box: "bg-surface-brand text-icon-error", badge: "text-text-error" },
  warning: { box: "bg-surface-brand text-icon-warning", badge: "text-text-warning" },
  neutral: { box: "bg-surface-subtle text-icon-muted", badge: "text-text-info" },
} as const;

/** The Overview's badges all sit on the brand surface, coloured by text only. */
const badgeText = {
  success: "text-text-success",
  warning: "text-text-warning",
  error: "text-text-error",
  info: "text-text-info",
  neutral: "text-text-default-badge",
} as const;

// The Overview card marks absences in brand surface rather than error.
const overviewCells = { ...attendanceCell, absent: "bg-surface-brand" };


function formatLongDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * The student profile. The server loads the student first; with `loading`
 * it only shows the skeleton, for while that happens.
 */
export function StudentProfile({
  id,
  loading = false,
}: {
  id: string;
  loading?: boolean;
}) {
  const [tab, setTab] = useTabParam(tabs);
  const studentQuery = useQuery({ ...adminQueries.user(id), enabled: !loading });

  // A missing user, or a user who isn't a student, gets the normal 404 page.
  const isNotFound =
    (studentQuery.error instanceof ApiError &&
      studentQuery.error.status === 404) ||
    (studentQuery.data !== undefined && studentQuery.data.role !== "STUDENT");
  if (isNotFound) notFound();

  const student = studentQuery.data;
  const name = student?.name ?? "";
  const firstName = student?.firstName || name.split(" ")[0];
  const assignments = student ? assignmentsFor(student) : undefined;
  const cohort = assignments?.cohorts[0];

  return (
    <>
      <AdminTopNav
        breadcrumb={
          [
            "People",
            { label: "Students", href: "/admin/students" },
            ...(student ? [{ label: name, href: `/admin/students/${id}` }] : []),
          ]
        }
      />
      <main className="min-w-0 flex-1 px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-semibold text-text-primary">
          Students Profile
        </h1>

        {/* The Overview has its own profile card; every other tab leads
          with this summary. */}
        {student && tab !== "overview" && (
          <StudentSummary student={student} />
        )}
        {studentQuery.isPending && tab !== "overview" && (
          <ProfileSummarySkeleton />
        )}

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CohortTabs
            label="Student profile sections"
            tabs={tabs}
            value={tab}
            onChange={setTab}
            className="shadow-[0_1px_3px_rgb(0_0_0/0.15)]"
          />
          {tab === "notes" && student && (
            <AddNoteDialog scope="admin" enrollmentId={enrollmentIdOf(student)} />
          )}
        </div>

        <div className="mt-6">
          {studentQuery.isPending && <TabSkeleton tab={tab} />}

          {studentQuery.isError && (
            <CohortEmptyState
              icon={UserCircle}
              title="Couldn't load this student"
              description={studentQuery.error.message}
            />
          )}

          {student && tab === "overview" && (
            <OverviewTab student={student} onTabChange={setTab} />
          )}
          {student && tab === "progress" && (
            <ProgressTab
              student={student}
              track={assignments?.tracks[0]}
              cohort={cohort}
            />
          )}
          {student && tab === "control-tower" && (
            <ControlTowerTab
              student={student}
              firstName={firstName}
              cohort={cohort}
            />
          )}
          {student && tab === "attendance" && (
            <AttendanceTab studentId={student.id} firstName={firstName} />
          )}
          {student && tab === "assignments" && (
            <AssignmentsTab student={student} firstName={firstName} />
          )}
          {student && tab === "mentorship" && (
            <MentorshipTab
              student={{
                id: student.id,
                name,
                email: student.email,
                image: student.image,
              }}
              mentor={student.mentor}
              track={assignments?.tracks[0]}
              cohort={cohort}
            />
          )}
          {student && tab === "notes" && (
            <NotesTab
              scope="admin"
              enrollmentId={enrollmentIdOf(student)}
              knownRoles={student.mentor ? { [student.mentor.id]: "Mentor" } : undefined}
            />
          )}
        </div>
      </main>
    </>
  );
}

function OverviewTab({
  student,
  onTabChange,
}: {
  student: AdminUser;
  onTabChange: (tab: Tab) => void;
}) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,657fr)_minmax(0,463fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <ProfileCard student={student} />
        <MentorCard mentor={student.mentor} />
        <ProgressCard student={student} onTabChange={onTabChange} />
        <DeadlinesCard student={student} onTabChange={onTabChange} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <HealthCard studentId={student.id} />
        <AttendanceCard studentId={student.id} />
        <StudentSessionsCard student={student} />
        <OverviewNotesCard student={student} onTabChange={onTabChange} />
      </div>
    </div>
  );
}

/** The compact profile shown above the tabs on every tab but the Overview. */
function StudentSummary({ student }: { student: AdminUser }) {
  const { tracks, cohorts } = assignmentsFor(student);
  const status = getStudentStatus(student);

  return (
    <div className="mt-6 flex w-full sm:w-fit max-w-full items-center gap-3 rounded-lg bg-surface-default px-3 py-6 shadow-[0_1px_3px_rgb(0_0_0/0.25)]">
      <PersonAvatar
        name={student.name}
        src={student.image}
        colorKey={student.id}
        size={60}
      />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="truncate text-lg/6 font-semibold text-text-primary">
          {nameWithDisplayName(student)}
        </p>
        <div className="flex flex-wrap gap-2">
          {tracks.map((track) => (
            <BrandBadge key={track} size="lg" className="text-text-info">
              {track}
            </BrandBadge>
          ))}
          <BrandBadge size="lg" className={badgeText[status.badge]}>
            {status.label}
          </BrandBadge>
          {cohorts.map((cohort) => (
            <BrandBadge key={cohort} size="lg" className="text-text-info">
              {cohort}
            </BrandBadge>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileCard({ student }: { student: AdminUser }) {
  const { tracks, cohorts } = assignmentsFor(student);
  const status = getStudentStatus(student);

  const details = [
    { icon: Call02, value: student.phoneNumber || "--" },
    {
      icon: Calendar03,
      value: student.onboardedAt
        ? `Joined ${formatLongDate(student.onboardedAt)}`
        : `Invited ${formatLongDate(student.createdAt)}`,
    },
    { icon: Mail02, value: student.email },
    { icon: Location01, value: student.location || "--" },
  ];

  return (
    <Card>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <PersonAvatar
            name={student.name}
            src={student.image}
            colorKey={student.id}
            size={80}
          />
          <div className="flex min-w-0 flex-col gap-2">
            <p className="truncate text-2xl font-semibold text-text-primary">
              {nameWithDisplayName(student)}
            </p>
            <div className="flex flex-wrap gap-2">
              {tracks.map((track) => (
                <BrandBadge key={track} size="lg" className="text-text-info">
                  {track}
                </BrandBadge>
              ))}
              <BrandBadge size="lg" className={badgeText[status.badge]}>
                {status.label}
              </BrandBadge>
              {cohorts.map((cohort) => (
                <BrandBadge key={cohort} size="lg" className="text-text-info">
                  {cohort}
                </BrandBadge>
              ))}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <MessageButton email={student.email} />
          <UserMoreActions user={student} />
        </div>
      </div>

      <div className="grid w-fit max-w-full grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-[auto_auto]">
        {details.map(({ icon, value }, index) => (
          <DetailItem key={index} icon={icon}>
            {value}
          </DetailItem>
        ))}
      </div>
    </Card>
  );
}

function MentorCard({ mentor }: { mentor: AdminUser["mentor"] }) {
  const sessions = useMentorshipSessions(mentor);
  const jobTitle = useMentorJobTitle(mentor);
  if (!mentor) {
    return (
      <Card className="gap-4">
        <CardHeader title="Mentor" />
        <p className="font-work text-sm text-text-muted">
          No mentor assigned yet.
        </p>
      </Card>
    );
  }

  const name = mentor.name;
  const [nextSession] = sessions.upcoming;

  return (
    <Card className="gap-4">
      <CardHeader title="Mentor" />
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <PersonAvatar
            name={name}
            src={mentor.image}
            colorKey={mentor.id}
            size={60}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <Link
              href={`/admin/mentors/${mentor.id}`}
              className="truncate text-lg/6 font-semibold text-text-primary hover:underline"
            >
              {name}
            </Link>
            <p className="truncate font-work text-sm text-text-secondary">
              {jobTitle}
            </p>
          </div>
        </div>
        <MessageButton email={mentor.email} />
      </div>
      <div className="flex items-start gap-2 p-2">
        <Calendar03 className="size-6 shrink-0 text-icon-secondary" />
        <div className="flex flex-col gap-1">
          <p className="font-work text-sm font-medium text-text-secondary">
            Next session
          </p>
          <p className="font-work text-[13px]/[18px] text-text-secondary">
            {nextSession ? `${nextSession.date} · ${nextSession.time}` : "--"}
          </p>
        </div>
      </div>
    </Card>
  );
}

/** How many modules the overview lists before "See all". */
const overviewModuleCount = 5;

function ProgressCard({
  student,
  onTabChange,
}: {
  student: AdminUser;
  onTabChange: (tab: Tab) => void;
}) {
  const { tracks } = assignmentsFor(student);
  const { progress } = useStudentProgress(student);
  const modules = progress?.modules ?? [];
  const [module, setModule] = React.useState("all");
  const moduleFilters = [
    { value: "all", label: "All modules" },
    ...modules.map((item) => ({ value: item.id, label: item.name })),
  ];
  const shown = modules
    .map((item, index) => ({ ...item, tone: toneOrder[index % toneOrder.length] }))
    .filter((item) => module === "all" || item.id === module)
    .slice(0, overviewModuleCount);
  const overall = progress?.overall ?? null;
  const trackName = tracks[0] ?? "track";

  return (
    <Card>
      <CardHeader
        title="Current Progress"
        subtitle={`Progress across the ${trackName} track curriculum`}
        action={
          <CardSelect
            label="Module"
            value={module}
            options={moduleFilters}
            onChange={setModule}
          />
        }
      />

      <div className="flex flex-col items-center gap-8 sm:flex-row sm:gap-12">
        <CircularProgress
          value={overall ?? 0}
          size={180}
          strokeWidth={12}
          trackClassName="text-surface-subtle"
          progressClassName="text-icon-brand"
        >
          <div className="flex flex-col items-center">
            <span className="text-[32px]/10 font-semibold text-text-primary">
              {overall === null ? "--" : `${overall}%`}
            </span>
            <span className="w-[68px] text-center font-work text-sm text-text-secondary">
              Overall progress
            </span>
          </div>
        </CircularProgress>

        <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
          <ul className="flex flex-col gap-4">
            {shown.map((item) => {
              const tone = moduleTones[item.tone];
              const Icon = tone.icon;
              return (
                <li key={item.id} className="flex items-start gap-3">
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg",
                      tone.box,
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <span
                        title={item.name}
                        className="line-clamp-2 font-work text-sm font-medium text-text-primary"
                      >
                        {item.name}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 font-work text-sm font-medium",
                          item.progress === null
                            ? "text-text-secondary"
                            : "text-text-primary",
                        )}
                      >
                        {item.progress === null
                          ? lessonCount(item.total)
                          : `${item.progress}%`}
                      </span>
                    </div>
                    <ProgressBar value={item.progress ?? 0} fillClassName={tone.bar} />
                  </div>
                </li>
              );
            })}
          </ul>
          {module === "all" && modules.length > overviewModuleCount && (
            <Button
              onClick={() => onTabChange("progress")}
              variant="tertiary"
              size="sm"
              className="self-start"
            >
              See all {modules.length} modules
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

/** One row in the deadlines, activities and notes lists. */
function ListItem({
  icon,
  iconClassName,
  title,
  detail,
  trailing,
}: {
  icon: React.ComponentType<{ className?: string }>;
  iconClassName: string;
  title: string;
  detail: string;
  trailing: React.ReactNode;
}) {
  return (
    <li className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <IconBox icon={icon} className={iconClassName} />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="truncate font-work text-sm font-medium text-text-primary">
            {title}
          </p>
          <p className="truncate font-work text-[13px]/[18px] text-text-secondary">
            {detail}
          </p>
        </div>
      </div>
      {trailing}
    </li>
  );
}

/** "Due today", "Due tomorrow" or "Due in 11 days". */
function dueLabel(daysLeft: number) {
  if (daysLeft <= 0) return "Due today";
  if (daysLeft === 1) return "Due tomorrow";
  return `Due in ${daysLeft} days`;
}

/** Red within 3 days, amber within two weeks, as in the design's examples. */
function deadlineTone(daysLeft: number): keyof typeof deadlineTones {
  if (daysLeft <= 3) return "error";
  if (daysLeft <= 14) return "warning";
  return "neutral";
}

function DeadlinesCard({
  student,
  onTabChange,
}: {
  student: AdminUser;
  onTabChange: (tab: Tab) => void;
}) {
  const { isPending, error, deadlines } = useStudentDeadlines(student);

  return (
    <Card>
      <CardHeader
        title="Upcoming Deadlines"
        action={
          <Button onClick={() => onTabChange("assignments")} variant="tertiary" size="sm">
            View all
          </Button>
        }
      />
      {isPending ? (
        <div className="flex flex-col gap-6">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      ) : deadlines.length === 0 ? (
        <p className="font-work text-sm text-text-muted">
          {error
            ? "Couldn't load this student's deadlines."
            : "No upcoming deadlines."}
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          <GroupLabel>Today</GroupLabel>
          <ul className="flex flex-col gap-6">
            {deadlines.map((deadline) => {
              const tone = deadlineTones[deadlineTone(deadline.daysLeft)];
              return (
                <ListItem
                  key={deadline.id}
                  icon={File01}
                  iconClassName={tone.box}
                  title={deadline.title}
                  detail="Assignment"
                  trailing={
                    <BrandBadge className={tone.badge}>
                      {dueLabel(deadline.daysLeft)}
                    </BrandBadge>
                  }
                />
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** How many months back the card's month picker reaches. */
const attendanceMonthChoices = 6;

function AttendanceCard({ studentId }: { studentId: string }) {
  const options = React.useMemo(() => {
    const now = currentMonth();
    return Array.from({ length: attendanceMonthChoices }, (_, index) => {
      const month = addMonths(now, -index);
      return { value: monthParam(month), label: monthLabel(month, "short"), month };
    });
  }, []);
  const [value, setValue] = React.useState(options[0].value);
  const selected = options.find((option) => option.value === value) ?? options[0];
  const engagement = useQuery({
    ...engagementQuery({ kind: "student", studentId }, value),
    placeholderData: keepPreviousData,
  });
  const { year, month } = selected.month;
  const byDay = new Map(
    (engagement.data?.days ?? []).map((day) => [day.dayOfMonth, day]),
  );
  const days = Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) =>
    attendanceDay(byDay.get(index + 1)),
  );
  const summary = engagement.data?.summary;
  const known = engagement.isSuccess;

  const statItems = [
    { value: known ? formatRate(sessionRate(summary!)) : "--", label: "Attendance rate" },
    { value: known ? summary!.sessionsPresent : "--", label: "Attended" },
    { value: known ? summary!.sessionsAbsent : "--", label: "Absent" },
  ];

  return (
    <Card>
      <CardHeader
        title="Live sessions attendance"
        subtitle="Attendance across scheduled live classes"
        action={
          <CardSelect
            label="Month"
            value={value}
            options={options}
            onChange={setValue}
          />
        }
      />

      {engagement.isError && (
        <p className="font-work text-xs text-text-error">
          Couldn&apos;t load attendance for this month.
        </p>
      )}
      <div
        className={cn(
          "flex items-end justify-between gap-6",
          engagement.isFetching && "opacity-60",
        )}
      >
        <AttendanceGrid
          size="small"
          monthLabel={monthLabel(selected.month, "short").split(" ")[0].toUpperCase()}
          leadingBlanks={new Date(year, month, 1).getDay()}
          days={days}
          cells={overviewCells}
        />

        <ul className="flex w-[88px] shrink-0 flex-col gap-2">
          {(
            Object.keys(attendanceLabels) as (keyof typeof attendanceLabels)[]
          ).map((status) => (
            <li
              key={status}
              className="flex items-center gap-2 font-work text-xs font-medium text-text-secondary"
            >
              <span
                className={cn("size-4 rounded-sm", overviewCells[status])}
              />
              {attendanceLabels[status]}
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-3 rounded-lg border border-border-default p-3">
        {statItems.map((stat) => (
          <p
            key={stat.label}
            className="border-r border-border-default p-2.5 text-center text-sm font-medium text-text-primary last:border-r-0"
          >
            {stat.value}
            <br />
            {stat.label}
          </p>
        ))}
      </div>
    </Card>
  );
}

function StudentSessionsCard({ student }: { student: AdminUser }) {
  const router = useRouter();
  const sessions = useStudentSessions(student);
  return (
    <UpcomingSessionsCard
      sessions={sessions.items}
      loading={sessions.loading}
      emptyMessage={
        sessions.failed ? "Couldn't load their sessions." : "No upcoming sessions."
      }
      onViewAll={() => router.push("/admin/calendar")}
    />
  );
}

/** The student's first enrollment, which the profile's tabs describe. */
function enrollmentIdOf(student: AdminUser) {
  return student.studentProfile?.[0]?.enrollment?.[0]?.id ?? "";
}

function OverviewNotesCard({
  student,
  onTabChange,
}: {
  student: AdminUser;
  onTabChange: (tab: Tab) => void;
}) {
  const notesQuery = useQuery(enrollmentNoteQueries.list("admin", enrollmentIdOf(student)));
  const notes = (notesQuery.data ?? []).slice(0, 2);
  return (
    <Card className="gap-4">
      <CardHeader
        title="Notes"
        action={
          <Button onClick={() => onTabChange("notes")} variant="tertiary" size="sm">
            View all
          </Button>
        }
      />
      {notesQuery.isPending && enrollmentIdOf(student) ? (
        <Skeleton className="h-14 w-full" />
      ) : notes.length === 0 ? (
        <p className="font-work text-sm text-text-secondary">
          {notesQuery.isError ? noteErrorMessage(notesQuery.error) : "No notes yet."}
        </p>
      ) : (
      <ul className="flex flex-col gap-4">
        {notes.map((note) => (
          <li key={note.id} className="flex flex-col gap-3">
            <p className="text-xs font-medium text-text-secondary">
              {formatNoteDate(note.createdAt)}
            </p>
            <div className="flex items-start justify-between gap-3">
              <div className="flex max-w-[316px] min-w-0 items-start gap-3">
                <IconBox
                  icon={File01}
                  className="bg-surface-subtle text-icon-secondary"
                />
                <p className="font-work text-[13px]/[18px] text-text-secondary">
                  {parseNoteBody(note.body).text}
                </p>
              </div>
              <span className="shrink-0 text-xs font-medium text-text-muted">
                By {note.author.name}
              </span>
            </div>
          </li>
        ))}
      </ul>
      )}
    </Card>
  );
}

/** What each tab looks like while the student loads. */
function TabSkeleton({ tab }: { tab: Tab }) {
  switch (tab) {
    case "overview":
      return <StudentOverviewSkeleton />;
    case "progress":
      return <ProgressTabSkeleton />;
    case "control-tower":
      return <ControlTowerTabSkeleton />;
    case "attendance":
      return <AttendanceTabSkeleton />;
    case "assignments":
      return <AssignmentsTabSkeleton />;
    case "mentorship":
      return <MentorshipTabSkeleton />;
    case "notes":
      return <NotesTabSkeleton />;
  }
}
