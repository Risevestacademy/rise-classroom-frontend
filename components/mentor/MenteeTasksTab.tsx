"use client";

import * as React from "react";
import { Field } from "@base-ui/react/field";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Add01, File01 } from "@/assets/icons";
import { CohortEmptyState } from "@/components/cohorts/CohortEmptyState";
import { BrandBadge, Card, CardHeader } from "@/components/student-profile/shared";
import { Button } from "@/components/ui/button";
import { DeleteConfirmDialog } from "@/components/ui/delete-confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { DueDateField } from "@/features/curriculum/components/DueDateField";
import type { WeeklyTask, WeeklyTaskStatus } from "@/lib/instructor";
import {
  canDeleteTask,
  createMenteeTask,
  deleteMenteeTask,
  menteeTaskKeys,
  menteeTaskQueries,
  reviewMenteeTask,
  type TaskReview,
} from "@/lib/mentor-tasks";
import { useCurrentMinute } from "@/lib/use-current-minute";

const statusLabels: Record<WeeklyTaskStatus, { label: string; text: string }> = {
  PENDING: { label: "Not started", text: "text-text-default-badge" },
  IN_PROGRESS: { label: "In progress", text: "text-text-info" },
  SUBMITTED: { label: "Awaiting review", text: "text-text-warning" },
  REVIEWED: { label: "Reviewed", text: "text-text-success" },
  OVERDUE: { label: "Overdue", text: "text-text-error" },
};

function dueLabel(iso: string) {
  return `Due ${new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

/** The weekly tasks a mentor has given one mentee, with ways to add and review them. */
export function MenteeTasksTab({
  scope,
  firstName,
}: {
  scope: { cohortId: string; trackId: string; studentProfileId: string } | null;
  firstName: string;
}) {
  const tasks = useQuery({
    ...menteeTaskQueries.list(scope?.studentProfileId ?? ""),
    enabled: Boolean(scope),
  });

  return (
    <Card className="gap-4">
      <CardHeader
        title="Weekly tasks"
        subtitle={`Tasks you've given ${firstName}`}
        action={scope && <AssignTaskDialog scope={scope} firstName={firstName} />}
      />

      {!scope ? (
        <p className="font-work text-sm text-text-muted">
          Tasks can&apos;t be given yet: you aren&apos;t assigned to {firstName}&apos;s track.
        </p>
      ) : tasks.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-16 rounded-lg" />
          ))}
        </div>
      ) : tasks.isError ? (
        <CohortEmptyState
          icon={File01}
          title="Couldn't load tasks"
          description={tasks.error.message}
        />
      ) : tasks.data.length === 0 ? (
        <CohortEmptyState
          icon={File01}
          title="No tasks yet"
          description={`Tasks you give ${firstName} show here.`}
        />
      ) : (
        <ul className="flex flex-col divide-y divide-border-default">
          {tasks.data.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              profileId={scope.studentProfileId}
              firstName={firstName}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

function TaskRow({
  task,
  profileId,
  firstName,
}: {
  task: WeeklyTask;
  profileId: string;
  firstName: string;
}) {
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = React.useState(false);
  const remove = useMutation({
    mutationFn: () => deleteMenteeTask(task.id),
    onSuccess: async () => {
      setDeleting(false);
      await queryClient.invalidateQueries({ queryKey: menteeTaskKeys.list(profileId) });
    },
  });
  const status = statusLabels[task.status];

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-base font-medium text-text-primary">{task.title}</p>
          <BrandBadge className={status.text}>{status.label}</BrandBadge>
          {task.isLate && <BrandBadge className="text-text-error">Late</BrandBadge>}
        </div>
        <p className="font-work text-sm text-text-secondary">{dueLabel(task.dueDate)}</p>
        {task.description && (
          <p className="font-work text-sm whitespace-pre-line text-text-primary">
            {task.description}
          </p>
        )}
        {task.submissionLink && (
          <a
            href={task.submissionLink}
            target="_blank"
            rel="noreferrer"
            className="w-fit font-work text-sm font-medium break-all text-text-brand hover:underline"
          >
            View submission
          </a>
        )}
        {task.feedback && (
          <p className="font-work text-sm text-text-secondary">
            Your feedback: {task.feedback}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {task.status === "SUBMITTED" && (
          <ReviewTaskDialog task={task} profileId={profileId} firstName={firstName} />
        )}
        {canDeleteTask(task) && (
          <Button variant="tertiary" size="medium" onClick={() => setDeleting(true)}>
            Delete
          </Button>
        )}
      </div>

      <DeleteConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        itemName={task.title}
        isPending={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </li>
  );
}

function AssignTaskDialog({
  scope,
  firstName,
}: {
  scope: { cohortId: string; trackId: string; studentProfileId: string };
  firstName: string;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [due, setDue] = React.useState<string | null>(null);
  const create = useMutation({
    mutationFn: () =>
      createMenteeTask(scope, {
        title: title.trim(),
        ...(description.trim() && { description: description.trim() }),
        dueDate: new Date(due!).toISOString(),
      }),
    onSuccess: async () => {
      handleOpenChange(false);
      await queryClient.invalidateQueries({
        queryKey: menteeTaskKeys.list(scope.studentProfileId),
      });
    },
  });

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setTitle("");
      setDescription("");
      setDue(null);
      create.reset();
    }
  }

  const now = useCurrentMinute();
  const dueInPast = due !== null && now !== null && new Date(due).getTime() <= now;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Button size="medium" className="shrink-0 gap-2" onClick={() => setOpen(true)}>
        <Add01 className="size-[18px]" />
        Give a task
      </Button>

      <DialogContent className="w-[512px]">
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate();
          }}
        >
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold text-text-primary">
              Give a task
            </DialogTitle>
            <DialogDescription className="font-work text-sm text-text-secondary">
              {firstName} gets a notification and submits a link when it&apos;s done.
            </DialogDescription>
          </DialogHeader>

          <FormField
            label="Title"
            required
            inputProps={{
              placeholder: "e.g. Rebuild the landing page header",
              value: title,
              onChange: (event) => setTitle(event.target.value),
              leadingIcon: null,
            }}
          />

          <Field.Root className="flex flex-col gap-1">
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What should they do, and what does done look like?"
              className="min-h-[120px]"
            />
          </Field.Root>

          <div className="flex flex-col gap-1">
            <DueDateField value={due} onChange={setDue} />
            {dueInPast && (
              <p className="font-work text-sm text-text-error">
                Pick a time in the future.
              </p>
            )}
          </div>

          {create.isError && (
            <p role="alert" className="font-work text-sm text-text-error">
              Couldn&apos;t give the task. {create.error.message}
            </p>
          )}

          <DialogFooter className="mt-0 gap-4 sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="lg"
              disabled={!title.trim() || !due || dueInPast || create.isPending}
            >
              {create.isPending ? "Giving task…" : "Give task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReviewTaskDialog({
  task,
  profileId,
  firstName,
}: {
  task: WeeklyTask;
  profileId: string;
  firstName: string;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [feedback, setFeedback] = React.useState("");
  const review = useMutation({
    mutationFn: (decision: TaskReview["decision"]) =>
      reviewMenteeTask(
        task.id,
        decision === "APPROVE"
          ? { decision, ...(feedback.trim() && { feedback: feedback.trim() }) }
          : { decision, feedback: feedback.trim() },
      ),
    onSuccess: async () => {
      handleOpenChange(false);
      await queryClient.invalidateQueries({ queryKey: menteeTaskKeys.list(profileId) });
    },
  });

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setFeedback("");
      review.reset();
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Button size="medium" onClick={() => setOpen(true)}>
        Review
      </Button>

      <DialogContent className="w-[512px]">
        <div className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold text-text-primary">
              Review “{task.title}”
            </DialogTitle>
            <DialogDescription className="font-work text-sm text-text-secondary">
              Approve it, or send it back to {firstName} with what to change.
            </DialogDescription>
          </DialogHeader>

          {task.submissionLink && (
            <a
              href={task.submissionLink}
              target="_blank"
              rel="noreferrer"
              className="w-fit font-work text-sm font-medium break-all text-text-brand hover:underline"
            >
              {task.submissionLink}
            </a>
          )}

          <Field.Root className="flex flex-col gap-1">
            <Label>Feedback</Label>
            <Textarea
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder="Needed when you ask for changes"
              className="min-h-[120px]"
            />
          </Field.Root>

          {review.isError && (
            <p role="alert" className="font-work text-sm text-text-error">
              Couldn&apos;t save your review. {review.error.message}
            </p>
          )}

          <DialogFooter className="mt-0 gap-4 sm:justify-end">
            <Button
              variant="secondary"
              size="lg"
              disabled={!feedback.trim() || review.isPending}
              onClick={() => review.mutate("REQUEST_CHANGES")}
            >
              Ask for changes
            </Button>
            <Button
              size="lg"
              disabled={review.isPending}
              onClick={() => review.mutate("APPROVE")}
            >
              Approve
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
