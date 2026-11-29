"use client";

import * as React from "react";
import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, LockOpen } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCurriculumScope } from "@/features/curriculum/scope";
import type { ModuleAccess, ModuleStatus } from "@/features/curriculum/types";

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/* The sentence under the heading, from the last unlock or lock. */
function accessSummary(access: ModuleAccess) {
  if (access.studentCount === undefined)
    return access.unlocked ? "Unlocked for the cohort." : "Locked for the cohort.";
  if (access.studentCount === 0) return "No students are enrolled on this track yet.";
  if (!access.unlocked) return `Locked for all ${plural(access.studentCount, "student")}.`;

  const waiting = access.studentCount - (access.openCount ?? 0);
  return waiting === 0
    ? `Unlocked for all ${plural(access.studentCount, "student")}.`
    : `Unlocked for ${plural(access.studentCount, "student")}. ${waiting} will get in once they finish the modules before this one.`;
}

/* The last access change for a module, kept in this browser so a reload still shows it. */
const storageKey = (moduleId: string) => `module-access:${moduleId}`;

function readSavedAccess(moduleId: string): ModuleAccess | undefined {
  try {
    const saved = window.localStorage.getItem(storageKey(moduleId));
    return saved ? (JSON.parse(saved) as ModuleAccess) : undefined;
  } catch {
    return undefined;
  }
}

function saveAccess(moduleId: string, access: ModuleAccess) {
  try {
    window.localStorage.setItem(storageKey(moduleId), JSON.stringify(access));
  } catch {
    /* Storage can be blocked; the card still works for this visit. */
  }
}

/*
 * Lets an admin or instructor open a module to every student on the track, or close it again,
 * with one button that shows the current state. `unlocked` comes from the API; the
 * student counts only come back from an unlock or lock, so the last one made from this
 * browser is kept while it still matches.
 */
export function ModuleAccessCard({
  moduleId,
  moduleStatus,
  unlocked: apiUnlocked,
  onChange,
}: {
  moduleId: string;
  moduleStatus: ModuleStatus;
  unlocked?: boolean;
  /* Called after an unlock or lock, which also opens or closes the module's lessons. */
  onChange?: () => void;
}) {
  const { api } = useCurriculumScope();
  const queryClient = useQueryClient();
  const accessKey = api.keys.moduleAccess(moduleId);
  const { data: access } = useQuery<ModuleAccess>({
    queryKey: accessKey,
    queryFn: skipToken,
    initialData: () => {
      const saved = readSavedAccess(moduleId);
      if (apiUnlocked === undefined || saved?.unlocked === apiUnlocked) return saved;
      return { unlocked: apiUnlocked };
    },
    staleTime: Infinity,
  });
  const [confirmLock, setConfirmLock] = React.useState(false);

  const accessMutation = useMutation({
    mutationFn: (unlocked: boolean) => api.setModuleAccess(moduleId, unlocked),
    onSuccess: (result) => {
      queryClient.setQueryData(accessKey, result);
      saveAccess(moduleId, result);
      setConfirmLock(false);
      onChange?.();
    },
  });

  const unlocked = access?.unlocked ?? false;
  const isPending = accessMutation.isPending;

  return (
    <section
      data-tour="module-access"
      className="rounded-xl border border-neutral-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-neutral-800">Student access</p>
        <Button
          variant="secondary"
          size="medium"
          aria-pressed={unlocked}
          aria-label={unlocked ? "Unlocked. Lock this module" : "Locked. Unlock this module"}
          title={unlocked ? "Click to lock" : "Click to unlock"}
          disabled={isPending}
          onClick={() => (unlocked ? setConfirmLock(true) : accessMutation.mutate(true))}
          className={
            unlocked
              ? "border-transparent bg-surface-success-badge text-text-success"
              : "border-neutral-200 text-neutral-800"
          }
        >
          {unlocked ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          {isPending && accessMutation.variables
            ? "Unlocking…"
            : unlocked
              ? "Unlocked"
              : "Locked"}
        </Button>
      </div>

      <p className="mt-2 text-sm text-neutral-500">
        {access
          ? accessSummary(access)
          : "Locked. Click the button to let every student on the track open its lessons. You can lock it again at any time."}
      </p>

      {access?.unlocked && (access.studentCount ?? 1) > 0 && (
        <p className="mt-2 text-xs text-neutral-500">
          Lessons you add later stay locked until you unlock the module again.
        </p>
      )}

      {moduleStatus === "DRAFT" && (
        <p className="mt-2 text-xs text-text-warning">
          This module is a draft. Students won&apos;t see it until it&apos;s
          published, even when it&apos;s unlocked.
        </p>
      )}

      {accessMutation.isError && !confirmLock && (
        <p role="alert" className="mt-2 text-xs text-text-error">
          {accessMutation.error.message}
        </p>
      )}

      <Dialog open={confirmLock} onOpenChange={(open) => !open && setConfirmLock(false)}>
        <DialogContent
          showClose={false}
          className="flex w-92.5 flex-col items-center text-center sm:p-6"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-warning-badge text-text-warning">
            <Lock className="h-4 w-4" />
          </span>
          <DialogTitle className="mt-5 text-base font-semibold">
            Lock this module?
          </DialogTitle>
          <DialogDescription className="mt-2 text-neutral-500">
            Students on the track won&apos;t be able to open its lessons until
            you unlock it again.
          </DialogDescription>
          {accessMutation.isError && (
            <p role="alert" className="mt-3 text-xs text-text-error">
              {accessMutation.error.message}
            </p>
          )}
          <div className="mt-5 flex gap-2">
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
              disabled={isPending}
              onClick={() => accessMutation.mutate(false)}
            >
              {isPending ? "Locking…" : "Yes, lock it"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
