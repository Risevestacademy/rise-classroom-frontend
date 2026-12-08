"use client";

import * as React from "react";
import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, RotateCcw } from "lucide-react";

import { MoreHorizontal } from "@/assets/icons";
import { EditTrackDialog } from "@/components/EditTrackDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  adminKeys,
  getTrackErrorMessage,
  updateTrack,
  type TrackStatus,
} from "@/lib/admin";
import { sessionQuery } from "@/lib/session-query";
import { cn } from "@/lib/utils";

const itemClass =
  "flex cursor-pointer rounded-md px-3 py-2 text-neutral-700 outline-none data-highlighted:bg-neutral-100 data-disabled:cursor-not-allowed data-disabled:text-neutral-300";

const onlySuperAdmins = "Only super admins can do this";

/** The "…" menu on a track card: view, edit, and suspend or reactivate. */
export function TrackActionsMenu({
  track,
}: {
  track: { id: string; name: string; status: TrackStatus };
}) {
  const { data: session } = useQuery(sessionQuery());
  const canManage = session?.user.role === "SUPERADMIN";
  const [editOpen, setEditOpen] = React.useState(false);
  const [statusOpen, setStatusOpen] = React.useState(false);
  const suspended = track.status === "SUSPENDED";

  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          aria-label={`${track.name} options`}
          className="flex size-8 items-center justify-center rounded-lg text-text-primary transition-colors hover:bg-neutral-100"
        >
          <MoreHorizontal className="size-4" />
        </Menu.Trigger>

        <Menu.Portal>
          <Menu.Positioner align="end" sideOffset={6} className="z-50">
            <Menu.Popup className="w-48 rounded-lg border border-neutral-200 bg-white p-1 text-sm shadow-lg outline-none">
              <Menu.Item
                render={<Link href={`/admin/tracks/${track.id}`} />}
                className={itemClass}
              >
                View details
              </Menu.Item>
              <Menu.Item
                disabled={!canManage}
                title={canManage ? undefined : onlySuperAdmins}
                onClick={() => setEditOpen(true)}
                className={itemClass}
              >
                Edit track
              </Menu.Item>
              <Menu.Item
                disabled={!canManage}
                title={canManage ? undefined : onlySuperAdmins}
                onClick={() => setStatusOpen(true)}
                className={cn(
                  itemClass,
                  !suspended &&
                    "text-text-error data-highlighted:bg-surface-error-badge",
                )}
              >
                {suspended ? "Reactivate track" : "Suspend track"}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      <EditTrackDialog trackId={track.id} open={editOpen} onOpenChange={setEditOpen} />
      <TrackStatusDialog track={track} open={statusOpen} onOpenChange={setStatusOpen} />
    </>
  );
}

/** Confirms suspending or reactivating a track, then saves it. */
function TrackStatusDialog({
  track,
  open,
  onOpenChange,
}: {
  track: { id: string; name: string; status: TrackStatus };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const reactivating = track.status === "SUSPENDED";
  const save = useMutation({
    mutationFn: () =>
      updateTrack(track.id, { status: reactivating ? "ACTIVE" : "SUSPENDED" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.allTracks() });
      queryClient.invalidateQueries({ queryKey: adminKeys.allCohorts() });
      onOpenChange(false);
    },
  });

  // Each opening starts without the previous attempt's error.
  const { reset } = save;
  React.useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  const Icon = reactivating ? RotateCcw : Ban;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!save.isPending) onOpenChange(next);
      }}
    >
      <DialogContent
        showClose={false}
        className="flex w-[370px] flex-col items-center text-center sm:p-6"
      >
        <span
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-lg",
            reactivating
              ? "bg-info-surface text-text-info"
              : "bg-surface-error-badge text-text-error",
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <DialogTitle className="mt-5 text-base font-semibold">
          {reactivating ? "Reactivate track?" : "Suspend track?"}
        </DialogTitle>
        <DialogDescription className="mt-2 text-neutral-500">
          {reactivating
            ? `“${track.name}” will become active again.`
            : `“${track.name}” will be marked as suspended. You can reactivate it later.`}
        </DialogDescription>
        {save.isError && (
          <p className="mt-3 text-sm text-text-error">
            {getTrackErrorMessage(save.error)}
          </p>
        )}
        <div className="mt-5 flex gap-2">
          <DialogClose
            disabled={save.isPending}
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
            variant={reactivating ? "primary" : "destructive"}
            size="lg"
            disabled={save.isPending}
            onClick={() => save.mutate()}
          >
            {save.isPending
              ? reactivating
                ? "Reactivating…"
                : "Suspending…"
              : reactivating
                ? "Yes, Reactivate"
                : "Yes, Suspend"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
