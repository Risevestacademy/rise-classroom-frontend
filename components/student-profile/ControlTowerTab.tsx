"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { File01 } from "@/assets/icons";
import { CohortEmptyState } from "@/components/cohorts/CohortEmptyState";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { adminQueries, type AdminUser } from "@/lib/admin";
import {
  controlTowerKeys,
  controlTowerQueries,
  reviewWeeklyMetric,
} from "@/lib/control-tower";
import {
  answeredCount,
  checkInQuestions,
  studentCheckIns,
  type CheckIn,
  type CheckInStatus,
} from "@/lib/student-check-ins";
import { useStudentProfileId } from "@/lib/student-profile";
import { cn } from "@/lib/utils";
import { BrandBadge, Card, CardHeader } from "./shared";
import { ControlTowerTabSkeleton } from "./skeletons";

const checkInStatus: Record<
  CheckInStatus,
  { label: string; text: string }
> = {
  ongoing: { label: "Ongoing", text: "text-text-info" },
  overdue: { label: "Overdue", text: "text-text-error" },
  submitted: { label: "Submitted", text: "text-text-success" },
};

export function ControlTowerTab({
  student,
  firstName,
  cohort,
}: {
  student: AdminUser;
  firstName: string;
  cohort?: string;
}) {
  const profile = useStudentProfileId(student);
  const { profileId } = profile;

  const cohortId = student.studentProfile?.[0]?.cohort?.id ?? "";
  const cohortQuery = useQuery({
    ...adminQueries.cohort(cohortId),
    enabled: cohortId.length > 0,
  });
  // Started here so the check-ins load alongside the cohort.
  useQuery(controlTowerQueries.weeklyMetrics(profileId));

  if (profile.isPending || (cohortId && cohortQuery.isPending)) {
    return <ControlTowerTabSkeleton />;
  }

  const error = profile.error ?? cohortQuery.error;
  if (error) return <LoadError message={error.message} />;

  if (!profileId) {
    return (
      <CohortEmptyState
        icon={File01}
        title="No check-ins to show"
        description={`${firstName}’s check-ins show here once they have a mentor.`}
      />
    );
  }

  return (
    <StudentCheckIns
      profileId={profileId}
      cohortDates={cohortQuery.data}
      firstName={firstName}
      cohort={cohort}
    />
  );
}

function LoadError({ message }: { message: string }) {
  return (
    <CohortEmptyState icon={File01} title="Couldn't load check-ins" description={message} />
  );
}

/**
 * A student's weekly check-ins. With `reviewable`, their mentor can leave
 * feedback on a submitted week and mark it reviewed.
 */
export function StudentCheckIns({
  profileId,
  cohortDates,
  firstName,
  cohort,
  reviewable = false,
}: {
  profileId: string;
  cohortDates?: { startDate: string; endDate: string };
  firstName: string;
  cohort?: string;
  reviewable?: boolean;
}) {
  const metrics = useQuery(controlTowerQueries.weeklyMetrics(profileId));

  if (metrics.isPending) return <ControlTowerTabSkeleton />;
  if (metrics.error) return <LoadError message={metrics.error.message} />;

  const checkIns = studentCheckIns(metrics.data, cohortDates);
  if (checkIns.length === 0) {
    return (
      <CohortEmptyState
        icon={File01}
        title="No check-ins yet"
        description={`${firstName}’s weekly check-ins show here once their cohort starts.`}
      />
    );
  }

  return (
    <CheckIns
      checkIns={checkIns}
      firstName={firstName}
      cohort={cohort}
      review={reviewable ? { profileId } : undefined}
    />
  );
}

function CheckIns({
  checkIns,
  firstName,
  cohort,
  review,
}: {
  checkIns: CheckIn[];
  firstName: string;
  cohort?: string;
  review?: { profileId: string };
}) {
  const [weekId, setWeekId] = React.useState(checkIns[0].id);
  const current = checkIns.find((item) => item.id === weekId) ?? checkIns[0];
  const answered = answeredCount(current.answers);

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,391fr)_minmax(0,721fr)]">
      <Card className="gap-3">
        <CardHeader
          size="h4"
          title="Weekly check-ins"
          subtitle={cohort}
          subtitleClassName="text-[13px]/[18px]"
        />
        {/* The design leaves an empty 8px row under the header. */}
        <div aria-hidden className="h-2" />
        <ul className="flex flex-col">
          {checkIns.map((item) => {
            const active = item.id === current.id;
            const status = checkInStatus[item.status];
            const count = answeredCount(item.answers);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setWeekId(item.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg p-2 text-left",
                    active ? "bg-brand-100" : "hover:bg-surface-background",
                  )}
                >
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-base font-medium text-text-primary">
                      Week {item.week}
                    </span>
                    <span className="truncate font-work text-sm text-text-primary">
                      {item.range}
                    </span>
                  </span>
                  <span className="flex w-[85px] shrink-0 flex-col items-end gap-1">
                    <BrandBadge className={status.text}>{status.label}</BrandBadge>
                    <span className="font-work text-sm text-text-secondary">
                      {count === 0 ? "--" : `${count} answered`}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="flex min-w-0 flex-col gap-4">
        <Card className="flex-row items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="text-xl font-semibold text-text-primary">
              Week {current.week} check-in
            </h2>
            <p className="font-work text-sm text-text-primary">
              {current.range}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-1">
            <p className="text-base font-medium text-text-primary">
              {current.status === "ongoing"
                ? "Week in progress"
                : `Week ${checkInStatus[current.status].label.toLowerCase()}`}
            </p>
            {current.daysLeft !== undefined && (
              <BrandBadge size="lg" className="text-text-warning">
                {current.daysLeft} days left
              </BrandBadge>
            )}
          </div>
        </Card>

        <Card className="gap-3">
          <div className="flex items-start justify-between gap-4 border-b border-border-default pb-3">
            <CardHeader
              size="h4"
              title="Student responses"
              subtitle={`Here are ${firstName}’s answers for this week’s check-in.`}
            />
            <p className="shrink-0 font-work text-sm font-medium tracking-[-0.01em] text-text-primary">
              {answered}/{checkInQuestions.length} Answered
            </p>
          </div>

          {checkInQuestions.map((question) => (
            <React.Fragment key={question.key}>
              {"section" in question && (
                <BrandBadge className="w-fit text-text-info">
                  {question.section}
                </BrandBadge>
              )}
              <div className="flex flex-col gap-1">
                <p className="py-0.5 text-sm font-medium text-text-primary">
                  {question.label}
                </p>
                <p className="h-[100px] overflow-y-auto rounded-xl bg-surface-subtle p-3 font-work text-[13px]/[18px] whitespace-pre-line text-text-primary">
                  {current.answers[question.key] || "--"}
                </p>
              </div>
            </React.Fragment>
          ))}
        </Card>

        <MentorFeedback
          key={current.id}
          checkIn={current}
          firstName={firstName}
          review={review}
        />
      </div>
    </div>
  );
}

/**
 * The mentor's feedback on the week. A mentor reviewing a submitted week gets
 * a form; everyone else sees the feedback once there is some.
 */
function MentorFeedback({
  checkIn,
  firstName,
  review,
}: {
  checkIn: CheckIn;
  firstName: string;
  review?: { profileId: string };
}) {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = React.useState("");
  const { metric } = checkIn;
  const save = useMutation({
    mutationFn: (id: string) =>
      reviewWeeklyMetric(id, {
        status: "REVIEWED",
        ...(feedback.trim() && { mentorFeedback: feedback.trim() }),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: controlTowerKeys.weeklyMetrics(review!.profileId),
      }),
  });

  const reviewed = metric?.status === "REVIEWED" || metric?.status === "COMPLETED";
  if (!review && !metric?.mentorFeedback) return null;

  return (
    <Card className="gap-3">
      <div className="flex items-start justify-between gap-4">
        <CardHeader size="h4" title="Mentor feedback" />
        {reviewed && <BrandBadge className="text-text-success">Reviewed</BrandBadge>}
      </div>

      {reviewed || !review ? (
        <p className="font-work text-[13px]/[18px] whitespace-pre-line text-text-primary">
          {metric?.mentorFeedback || "No feedback was left for this week."}
        </p>
      ) : metric?.status !== "SUBMITTED" ? (
        <p className="font-work text-sm text-text-muted">
          You can review this week once {firstName} submits it.
        </p>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(metric.id);
          }}
        >
          <Textarea
            aria-label="Feedback for this week"
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            placeholder={`What should ${firstName} keep doing or change? (optional)`}
            className="min-h-[100px]"
          />
          {save.isError && (
            <p role="alert" className="font-work text-sm text-text-error">
              Couldn&apos;t save your review. {save.error.message}
            </p>
          )}
          <Button type="submit" size="medium" className="self-end" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Mark as reviewed"}
          </Button>
        </form>
      )}
    </Card>
  );
}
