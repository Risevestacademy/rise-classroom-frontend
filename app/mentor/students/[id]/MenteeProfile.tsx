"use client";

import { notFound, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { Calendar03, File01, Mail02, UserCircle } from "@/assets/icons";
import { AppTopNav } from "@/components/AppTopNav";
import { CohortEmptyState } from "@/components/cohorts/CohortEmptyState";
import { CohortTabs } from "@/components/cohorts/CohortTabs";
import { MenteeTasksTab } from "@/components/mentor/MenteeTasksTab";
import { AddNoteDialog } from "@/components/student-profile/AddNoteDialog";
import { NotesTab } from "@/components/student-profile/NotesTab";
import { UpcomingSessionsCard } from "@/components/MentorOverviewCards";
import { PersonAvatar } from "@/components/PersonAvatar";
import { EngagementOverviewCard } from "@/components/student-profile/EngagementOverviewCard";
import { EngagementTab } from "@/components/student-profile/EngagementTab";
import { StudentCheckIns } from "@/components/student-profile/ControlTowerTab";
import { MentorshipSessions } from "@/components/student-profile/MentorshipTab";
import {
  BrandBadge,
  Card,
  CardHeader,
  DetailItem,
  MessageButton,
} from "@/components/student-profile/shared";
import {
  EngagementTabSkeleton,
  NotesTabSkeleton,
  ControlTowerTabSkeleton,
  ProfileSummarySkeleton,
  StudentOverviewSkeleton,
} from "@/components/student-profile/skeletons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { controlTowerQueries } from "@/lib/control-tower";
import type { EngagementSource } from "@/lib/engagement";
import { mentorTrackStudentsQuery, myMenteesQuery, type MyMentee } from "@/lib/mentors";
import { profileQueries, type Membership } from "@/lib/profile";
import { answeredCount, checkInQuestions, studentCheckIns } from "@/lib/student-check-ins";
import { useMentorshipSessions } from "@/lib/student-profile";
import { useTabParam } from "@/lib/use-tab-param";

const tabs = [
  { value: "overview", label: "Overview" },
  { value: "control-tower", label: "Control Tower" },
  { value: "engagement", label: "Engagement" },
  { value: "mentorship", label: "Mentorship" },
  { value: "tasks", label: "Weekly tasks" },
  { value: "notes", label: "Notes" },
] as const;

type Tab = (typeof tabs)[number]["value"];

function formatLongDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * One of the signed-in mentor's students. A mentor only mentors within their
 * own cohort and track, so the track and the cohort's dates come from the
 * mentor's own membership for the student's cohort.
 */
export function MenteeProfile({ userId }: { userId: string }) {
  const [tab, setTab] = useTabParam(tabs);
  const mentees = useQuery(myMenteesQuery());
  const me = useQuery(profileQueries.me());

  const mentee = mentees.data?.find((item) => item.student.user.id === userId);
  const membership = me.data?.memberships.find(
    (item) => item.cohort?.id === mentee?.student.cohort.id,
  );
  const trackStudents = useQuery(
    mentorTrackStudentsQuery(mentee?.student.cohort.id ?? "", membership?.track?.id ?? ""),
  );
  const enrollmentId =
    trackStudents.data?.find((item) => item.user.id === userId)?.enrollmentId ?? "";
  const sessions = useMentorshipSessions(
    me.data && mentee ? { id: me.data.id, mentorshipId: mentee.id } : null,
    userId,
  );

  // Anyone who isn't one of their students gets the normal 404 page.
  if (mentees.data && !mentee) notFound();

  const name = mentee?.student.user.name ?? "";
  const firstName = name.split(" ")[0];
  const loading = mentees.isPending || me.isPending;
  const error = mentees.error ?? me.error;

  return (
    <>
      <AppTopNav
        basePath="/mentor"
        breadcrumb={[
          "Overview",
          { label: "Students", href: "/mentor/students" },
          ...(mentee ? [{ label: name, href: `/mentor/students/${userId}` }] : []),
        ]}
      />
      <main className="min-w-0 flex-1 px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-semibold text-text-primary">Student profile</h1>

        {tab !== "overview" &&
          (mentee ? (
            <StudentSummary mentee={mentee} membership={membership} />
          ) : (
            loading && <ProfileSummarySkeleton />
          ))}

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CohortTabs
            label="Student profile sections"
            tabs={tabs}
            value={tab}
            onChange={setTab}
            className="shadow-[0_1px_3px_rgb(0_0_0/0.15)]"
          />
          {tab === "notes" && <AddNoteDialog scope="mentor" enrollmentId={enrollmentId} />}
        </div>

        <div className="mt-6">
          {error ? (
            <CohortEmptyState
              icon={UserCircle}
              title="Couldn't load this student"
              description={error.message}
            />
          ) : loading || !mentee ? (
            tab === "control-tower" ? (
              <ControlTowerTabSkeleton />
            ) : tab === "engagement" ? (
              <EngagementTabSkeleton />
            ) : tab === "notes" ? (
              <NotesTabSkeleton />
            ) : (
              <StudentOverviewSkeleton />
            )
          ) : (
            <>
              {tab === "overview" && (
                <OverviewTab
                  mentee={mentee}
                  membership={membership}
                  sessions={sessions}
                  onTabChange={setTab}
                />
              )}
              {tab === "control-tower" && (
                <StudentCheckIns
                  profileId={mentee.student.id}
                  cohortDates={cohortDates(membership)}
                  firstName={firstName}
                  cohort={mentee.student.cohort.name}
                  reviewable
                />
              )}
              {tab === "engagement" && (
                <EngagementTab
                  firstName={firstName}
                  source={engagementSourceFor(mentee, membership)}
                />
              )}
              {tab === "mentorship" && <MentorshipSessions sessions={sessions} />}
              {tab === "notes" &&
                (enrollmentId ? (
                  <NotesTab scope="mentor" enrollmentId={enrollmentId} />
                ) : trackStudents.isLoading ? (
                  <NotesTabSkeleton />
                ) : (
                  <CohortEmptyState
                    icon={UserCircle}
                    title="Couldn't load the notes"
                    description={
                      trackStudents.error?.message ??
                      "This student's enrollment couldn't be found."
                    }
                  />
                ))}
              {tab === "tasks" && (
                <MenteeTasksTab
                  firstName={firstName}
                  scope={
                    membership?.track
                      ? {
                          cohortId: mentee.student.cohort.id,
                          trackId: membership.track.id,
                          studentProfileId: mentee.student.id,
                        }
                      : null
                  }
                />
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}

/* A mentee's engagement in their cohort, on the mentor's own track. */
function engagementSourceFor(mentee: MyMentee, membership?: Membership): EngagementSource {
  return {
    kind: "student",
    studentId: mentee.student.user.id,
    cohortId: mentee.student.cohort.id,
    trackId: membership?.track?.id,
  };
}

function cohortDates(membership: Membership | undefined) {
  const cohort = membership?.cohort;
  return cohort?.startDate && cohort.endDate
    ? { startDate: cohort.startDate, endDate: cohort.endDate }
    : undefined;
}

function Badges({ mentee, membership }: { mentee: MyMentee; membership?: Membership }) {
  return (
    <div className="flex flex-wrap gap-2">
      {membership?.track && (
        <BrandBadge size="lg" className="text-text-info">
          {membership.track.name}
        </BrandBadge>
      )}
      <BrandBadge size="lg" className="text-text-info">
        {mentee.student.cohort.name}
      </BrandBadge>
    </div>
  );
}

/** The compact profile above every tab but the Overview. */
function StudentSummary({ mentee, membership }: { mentee: MyMentee; membership?: Membership }) {
  const { user } = mentee.student;
  return (
    <div className="mt-6 flex w-full max-w-full items-center gap-3 rounded-lg bg-surface-default px-3 py-6 shadow-[0_1px_3px_rgb(0_0_0/0.25)] sm:w-fit">
      <PersonAvatar name={user.name} src={user.image} colorKey={user.id} size={60} />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="truncate text-lg/6 font-semibold text-text-primary">{user.name}</p>
        <Badges mentee={mentee} membership={membership} />
      </div>
    </div>
  );
}

function OverviewTab({
  mentee,
  membership,
  sessions,
  onTabChange,
}: {
  mentee: MyMentee;
  membership?: Membership;
  sessions: ReturnType<typeof useMentorshipSessions>;
  onTabChange: (tab: Tab) => void;
}) {
  const router = useRouter();
  const { user } = mentee.student;

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,657fr)_minmax(0,463fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <PersonAvatar name={user.name} src={user.image} colorKey={user.id} size={80} />
              <div className="flex min-w-0 flex-col gap-2">
                <p className="truncate text-2xl font-semibold text-text-primary">{user.name}</p>
                <Badges mentee={mentee} membership={membership} />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <MessageButton email={user.email} />
            </div>
          </div>
          <div className="grid w-fit max-w-full grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-[auto_auto]">
            <DetailItem icon={Mail02}>{user.email}</DetailItem>
            <DetailItem icon={Calendar03}>
              Your student since {formatLongDate(mentee.assignedAt)}
            </DetailItem>
          </div>
        </Card>

        <ThisWeekCard
          profileId={mentee.student.id}
          membership={membership}
          onOpen={() => onTabChange("control-tower")}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <EngagementOverviewCard source={engagementSourceFor(mentee, membership)} />
        <UpcomingSessionsCard
          sessions={sessions.upcoming}
          loading={sessions.loading}
          emptyMessage={
            sessions.failed ? "Couldn't load your sessions." : "No upcoming sessions."
          }
          onViewAll={() => router.push("/mentor/live-sessions")}
        />
      </div>
    </div>
  );
}

/** This week's check-in at a glance, with the way into the Control Tower tab. */
function ThisWeekCard({
  profileId,
  membership,
  onOpen,
}: {
  profileId: string;
  membership?: Membership;
  onOpen: () => void;
}) {
  const metrics = useQuery(controlTowerQueries.weeklyMetrics(profileId));
  const [latest] = metrics.data ? studentCheckIns(metrics.data, cohortDates(membership)) : [];
  const reviewed =
    latest?.metric?.status === "REVIEWED" || latest?.metric?.status === "COMPLETED";
  const summary = !latest
    ? "No check-ins yet."
    : reviewed
      ? "You've reviewed this week."
      : latest.status === "submitted"
        ? "Submitted and waiting for your review."
        : latest.status === "ongoing"
          ? "Not submitted yet."
          : "Not submitted.";

  return (
    <Card className="gap-4">
      <CardHeader
        title="Latest check-in"
        action={
          <Button onClick={onOpen} variant="tertiary" size="sm">
            Open
          </Button>
        }
      />
      {metrics.isPending ? (
        <Skeleton className="h-12 rounded-lg" />
      ) : metrics.isError ? (
        <p className="font-work text-sm text-text-muted">Couldn&apos;t load their check-ins.</p>
      ) : (
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-brand text-icon-info">
            <File01 className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col gap-1 font-work">
            <p className="text-sm font-medium text-text-primary">
              {latest ? `Week ${latest.week} · ${latest.range}` : "Weekly check-ins"}
            </p>
            <p className="text-[13px]/[18px] text-text-secondary">
              {summary}
              {latest && ` ${answeredCount(latest.answers)}/${checkInQuestions.length} answered.`}
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}
