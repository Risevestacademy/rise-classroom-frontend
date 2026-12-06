"use client";

import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Mail } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api";
import { resendInvite, type Academy, type AcademyAdmin } from "@/lib/platform";

/* What went wrong, in words the platform admin can act on. */
function errorMessage(error: Error) {
  if (error instanceof ApiError && error.status === 429) {
    return "An invite was sent less than a minute ago. Wait a minute, then try again.";
  }
  return error.message || "Couldn’t resend the invite. Please try again.";
}

/* Asks before emailing an academy's super admin their set-up link again,
   then says whether it went. */
export function ResendInviteDialog({
  academy,
  admin,
  open,
  onOpenChange,
}: {
  academy: Academy;
  admin: AcademyAdmin;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const resend = useMutation({ mutationFn: () => resendInvite(admin.id) });
  const sent = resend.isSuccess;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resend.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent
        showClose={false}
        className="flex w-[480px] flex-col items-center text-center sm:p-6"
      >
        <span
          className={
            sent
              ? "flex size-10 items-center justify-center rounded-lg bg-surface-success-badge text-text-success"
              : "flex size-10 items-center justify-center rounded-lg bg-surface-info-badge text-text-info"
          }
        >
          {sent ? <CheckCircle2 className="size-4" /> : <Mail className="size-4" />}
        </span>

        <DialogTitle className="mt-5 text-base font-semibold">
          {sent ? "Invite sent" : "Resend the invite?"}
        </DialogTitle>
        <DialogDescription className="mt-2 text-neutral-500">
          {sent
            ? resend.data.emailSent
              ? `${admin.name} has a new email at ${admin.email} with a link to set up ${academy.name}.`
              : `The invite was renewed, but the email to ${admin.email} couldn’t be sent. Try again in a minute.`
            : `${admin.name} will get a new email at ${admin.email} with a link to set up ${academy.name}.`}
        </DialogDescription>

        {resend.isError && (
          <p role="alert" className="mt-3 text-xs text-text-error">
            {errorMessage(resend.error)}
          </p>
        )}

        <div className="mt-5 flex gap-2">
          {sent ? (
            <DialogClose render={<Button size="lg" />}>Done</DialogClose>
          ) : (
            <>
              <DialogClose
                render={
                  <Button
                    variant="secondary"
                    size="lg"
                    className="border-neutral-200 text-neutral-800"
                  />
                }
              >
                Cancel
              </DialogClose>
              <Button
                size="lg"
                disabled={resend.isPending}
                onClick={() => resend.mutate()}
              >
                {resend.isPending ? "Sending…" : "Resend invite"}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
