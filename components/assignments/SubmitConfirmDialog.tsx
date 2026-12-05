"use client";

import { AlertCircle, File, Link2, PenLine, Save, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SubmissionType } from "@/features/curriculum/types";
import { cn } from "@/lib/utils";

/* What the student is about to hand in, worded for each way of submitting. */
const workOf: Record<SubmissionType, { icon: LucideIcon; label: string; noun: string }> = {
  LINK: { icon: Link2, label: "Link", noun: "link" },
  TEXT: { icon: PenLine, label: "Your answer", noun: "answer" },
  FILE_UPLOAD: { icon: File, label: "File", noun: "file" },
};

/* A link reads best without its scheme, as people usually write it. */
function shortLink(value: string) {
  return value.replace(/^https?:\/\//, "").replace(/^www\./, "");
}

export type WorkAction = "submit" | "draft";

/*
 * The last check before the student's work is sent: submitted for good, or
 * saved as a draft. Either way it shows the work one more time.
 */
export function SubmitConfirmDialog({
  action = "submit",
  open,
  onOpenChange,
  type,
  work,
  late,
  pending,
  resubmittable = false,
  onConfirm,
}: {
  action?: WorkAction;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: SubmissionType;
  /* The link, the answer, or the file's name. */
  work: string;
  /* Past the due date, so a submission will be marked late. */
  late: boolean;
  /* The work is being sent. */
  pending: boolean;
  /* The work can still be replaced after it's submitted, until it's reviewed. */
  resubmittable?: boolean;
  onConfirm: () => void;
}) {
  const { icon: Icon, label, noun } = workOf[type];
  const draft = action === "draft";
  const MarkIcon = draft ? Save : AlertCircle;

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent showClose={false} className="flex w-[440px] flex-col sm:p-8">
        <span
          className={cn(
            "flex size-14 items-center justify-center rounded-full",
            draft
              ? "bg-surface-brand text-brand-primary"
              : "bg-surface-warning-badge text-text-warning",
          )}
        >
          <MarkIcon className="size-6" />
        </span>
        <DialogTitle className="mt-6 text-lg font-medium text-neutral-800">
          {draft ? "Save as a draft?" : "Submit this assignment?"}
        </DialogTitle>
        <DialogDescription className="mt-2 text-sm text-neutral-500">
          {draft ? (
            <>
              Your instructor won&apos;t see your {noun} until you submit it. You
              can keep changing it until then.
            </>
          ) : resubmittable ? (
            <>
              You can still change your {noun} until it&apos;s reviewed.
              {late && " The due date has passed, so it will be marked late."}
            </>
          ) : (
            <>
              You won&apos;t be able to edit it after you submit, so check your{" "}
              {noun} before you continue.
              {late && " The due date has passed, so it will be marked late."}
            </>
          )}
        </DialogDescription>

        <div className="mt-6 flex items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3.5">
          <Icon aria-hidden className="size-5 shrink-0 text-neutral-600" />
          <div className="min-w-0">
            <p className="text-xs text-neutral-500">{label}</p>
            <p
              className={
                type === "TEXT"
                  ? "line-clamp-2 text-sm whitespace-pre-line text-neutral-800"
                  : "truncate text-sm text-neutral-800"
              }
            >
              {type === "LINK" ? shortLink(work) : work}
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <DialogClose
            disabled={pending}
            render={
              <Button
                variant="secondary"
                size="lg"
                className="border-neutral-200 text-neutral-800"
              />
            }
          >
            Go back
          </DialogClose>
          <Button size="lg" disabled={pending} onClick={onConfirm}>
            {draft
              ? pending
                ? "Saving…"
                : "Save draft"
              : pending
                ? "Submitting…"
                : "Submit"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
