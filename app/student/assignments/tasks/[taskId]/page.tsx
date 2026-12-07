"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  Link2,
  Lock,
  MessageSquareText,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCompanionCheer } from "@/components/mascot/Companion";
import { FormField } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { SubmitConfirmDialog } from "@/components/assignments/SubmitConfirmDialog";
import { SubmittedWork } from "@/components/assignments/SubmittedWork";
import { Notice } from "@/components/lessons/Notice";
import { formatDate, formatTime } from "@/features/curriculum/mappers";
import type { WeeklyTask, WeeklyTaskStatus } from "@/lib/instructor";
import {
  startWeeklyTask,
  studentQueries,
  studentWeeklyTaskKeys,
  submitWeeklyTask,
} from "@/lib/student";
import { toHttpUrl } from "@/lib/student-lessons";

const listHref = "/student/assignments";

function formatDue(value: string) {
  return `${formatDate(value)} · ${formatTime(value)}`;
}

function isPastDue(dueAt: string) {
  return new Date(dueAt).getTime() < Date.now();
}

const statusBadges: Record<
  WeeklyTaskStatus,
  { label: string; status: "neutral" | "info" | "warning" | "success" | "error" }
> = {
  PENDING: { label: "Not started", status: "neutral" },
  IN_PROGRESS: { label: "In progress", status: "info" },
  SUBMITTED: { label: "Submitted", status: "info" },
  REVIEWED: { label: "Reviewed", status: "success" },
  OVERDUE: { label: "Missed", status: "error" },
};

/* Feedback on a task that's open again means the reviewer asked for changes. */
function changesRequested(task: WeeklyTask) {
  return Boolean(task.feedback) && task.status !== "REVIEWED";
}

function SubmissionForm({ task }: { task: WeeklyTask }) {
  const queryClient = useQueryClient();
  const cheer = useCompanionCheer();
  const [link, setLink] = useState(task.submissionLink ?? "");
  const [confirming, setConfirming] = useState(false);

  const trimmed = link.trim();
  const linkInvalid = trimmed !== "" && !toHttpUrl(trimmed);
  const hasWork = trimmed !== "" && !linkInvalid;
  const resubmitting = task.status === "SUBMITTED";
  const pastDue = isPastDue(task.dueDate);

  function onSaved(saved: WeeklyTask) {
    queryClient.setQueryData(studentWeeklyTaskKeys.task(task.id), saved);
    queryClient.invalidateQueries({ queryKey: studentWeeklyTaskKeys.all });
  }

  const start = useMutation({
    mutationFn: () => startWeeklyTask(task.id),
    onSuccess: onSaved,
  });

  const submit = useMutation({
    mutationFn: () => submitWeeklyTask(task.id, trimmed),
    onSuccess: (saved) => {
      onSaved(saved);
      cheer("Submitted. That one is off your list.");
    },
    /* A failure shows under the form, so the dialog steps aside either way. */
    onSettled: () => setConfirming(false),
  });

  const busy = start.isPending || submit.isPending;
  const error = start.error ?? submit.error;

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (hasWork && !busy) setConfirming(true);
        }}
        className="flex flex-col gap-5"
      >
        <FormField
          label="Link to your work"
          required
          invalid={linkInvalid}
          error={linkInvalid ? "Enter a full link, starting with https://" : undefined}
          hint={linkInvalid ? undefined : "For example a Figma file, Google Doc or GitHub repo"}
          inputProps={{
            type: "basic",
            size: "medium",
            value: link,
            onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
              setLink(event.target.value),
            placeholder: "https://",
            leadingIcon: <Link2 />,
          }}
        />

        {pastDue && !task.submittedAt && (
          <p className="flex items-start gap-2 rounded-xl bg-surface-warning-badge px-3 py-2.5 text-xs text-text-warning">
            <AlertCircle className="mt-px h-4 w-4 shrink-0" />
            The due date has passed. You can still submit, but it will be marked late.
          </p>
        )}

        {error && (
          <p role="alert" className="text-xs text-text-error">
            {error.message}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            size="lg"
            disabled={
              !hasWork || busy || (resubmitting && trimmed === task.submissionLink)
            }
            className="w-full"
          >
            {submit.isPending
              ? "Submitting…"
              : resubmitting
                ? "Update submission"
                : "Submit task"}
          </Button>
          {task.status === "PENDING" && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              disabled={busy}
              onClick={() => start.mutate()}
              className="w-full border-neutral-200 text-neutral-800"
            >
              {start.isPending ? "Starting…" : "Mark as in progress"}
            </Button>
          )}
          <p className="text-center text-xs text-neutral-400">
            You can change your link until it&apos;s reviewed.
          </p>
        </div>
      </form>
      <SubmitConfirmDialog
        open={confirming}
        onOpenChange={(open) => !open && setConfirming(false)}
        type="LINK"
        work={trimmed}
        late={pastDue}
        pending={busy}
        resubmittable
        onConfirm={() => submit.mutate()}
      />
    </>
  );
}

function TaskView({ task }: { task: WeeklyTask }) {
  const badge = statusBadges[task.status];
  const from = task.instructor?.name;
  const reviewed = task.status === "REVIEWED";

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-3 text-xs">
        <Link
          href={listHref}
          aria-label="Back to assignments"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <Link href={listHref} className="text-neutral-400 hover:text-neutral-600">
          Assignments
        </Link>
        <ChevronRight className="h-3 w-3 text-neutral-400" />
        <span className="truncate font-medium text-neutral-800">{task.title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-xl font-medium text-neutral-800">{task.title}</h1>
              <p className="mt-1 text-sm text-neutral-400">
                Due {formatDue(task.dueDate)} · Submit as link
              </p>
              {(from || task.topic?.title) && (
                <p className="mt-1 text-xs text-neutral-500">
                  {[from && `From ${from}`, task.topic?.title].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
            <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
              <Badge variant="light" status={badge.status}>
                {badge.label}
              </Badge>
              {task.isLate && (
                <Badge variant="light" status="warning">
                  Late
                </Badge>
              )}
            </span>
          </div>

          {task.description ? (
            <section>
              <h2 className="text-sm font-medium text-neutral-800">Description</h2>
              <p className="mt-2 text-sm whitespace-pre-wrap text-neutral-600">
                {task.description}
              </p>
            </section>
          ) : (
            <p className="text-sm text-neutral-500">
              No description was added to this task.
            </p>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          {reviewed && (
            <section className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-neutral-500">Result</p>
              <p className="mt-1 text-lg font-medium text-neutral-800">Approved</p>
              {task.feedback && (
                <div className="mt-4 rounded-2xl bg-surface-brand p-4">
                  <p className="text-xs font-medium text-brand-700">
                    Feedback{from ? ` from ${from}` : ""}
                  </p>
                  <p className="mt-1 text-sm whitespace-pre-wrap text-neutral-600">
                    {task.feedback}
                  </p>
                </div>
              )}
              {task.reviewedAt && (
                <p className="mt-3 text-xs text-neutral-400">
                  Reviewed {formatDue(task.reviewedAt)}
                </p>
              )}
            </section>
          )}

          {changesRequested(task) && (
            <div className="flex items-start gap-3 rounded-2xl bg-surface-error-badge p-4">
              <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-text-error" />
              <div>
                <p className="text-sm font-medium text-neutral-800">
                  {from ? `${from} asked for changes` : "Changes were requested"}
                </p>
                <p className="mt-1 text-sm whitespace-pre-wrap text-neutral-600">
                  {task.feedback}
                </p>
              </div>
            </div>
          )}

          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="text-sm font-medium text-neutral-800">Your work</h2>
            <div className="mt-4">
              {reviewed ? (
                <div className="flex flex-col gap-3">
                  {task.submissionLink && (
                    <SubmittedWork
                      work={{ submissionType: "LINK", linkUrl: task.submissionLink }}
                    />
                  )}
                  {task.submittedAt && (
                    <p className="text-xs text-neutral-400">
                      Submitted {formatDue(task.submittedAt)}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {task.status === "SUBMITTED" && task.submittedAt && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-neutral-400">
                        Submitted {formatDue(task.submittedAt)}
                      </p>
                      <Badge variant="light" status="info" size="sm">
                        Awaiting review
                      </Badge>
                    </div>
                  )}
                  <SubmissionForm key={task.submittedAt ?? task.status} task={task} />
                </div>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function TaskSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-9 w-56" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-6 w-[280px]" />
          <Skeleton className="h-4 w-[200px]" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-[280px] w-full rounded-2xl" />
      </div>
    </div>
  );
}

export default function StudentTaskPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const taskQuery = useQuery(studentQueries.weeklyTask(taskId));

  if (taskQuery.isPending) return <TaskSkeleton />;

  if (taskQuery.isError) {
    return (
      <Notice
        icon={Lock}
        title="This task isn't available"
        message={taskQuery.error.message ?? "It may have been removed by whoever assigned it."}
      >
        <Link
          href={listHref}
          className="inline-flex h-10 items-center rounded-lg bg-brand-primary px-5 text-sm font-medium text-white hover:bg-brand-primary-hover"
        >
          Back to assignments
        </Link>
      </Notice>
    );
  }

  return <TaskView task={taskQuery.data} />;
}
