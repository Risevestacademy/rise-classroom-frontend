"use client";

import * as React from "react";
import { Menu } from "@base-ui/react/menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pin } from "lucide-react";

import { InformationCircle, MoreHorizontal } from "@/assets/icons";
import { PersonAvatar } from "@/components/PersonAvatar";
import { NoteDialog } from "@/components/student-profile/AddNoteDialog";
import { NotesTabSkeleton } from "@/components/student-profile/skeletons";
import { DeleteConfirmDialog } from "@/components/ui/delete-confirm-dialog";
import { SuccessToast } from "@/components/ui/toast";
import {
  deleteEnrollmentNote,
  enrollmentNoteQueries,
  formatNoteDate,
  noteAuthorRole,
  noteErrorMessage,
  notePermissions,
  parseNoteBody,
  refreshEnrollmentNotes,
  setEnrollmentNotePinned,
  type EnrollmentNote,
  type NotesScope,
} from "@/lib/enrollment-notes";
import { sessionQuery } from "@/lib/session-query";
import { cn } from "@/lib/utils";

type Viewer = Parameters<typeof notePermissions>[1];

export function NotesTab({
  scope,
  enrollmentId,
  knownRoles,
}: {
  scope: NotesScope;
  enrollmentId: string;
  /** Role labels for authors other than the viewer, by user id. */
  knownRoles?: Record<string, string>;
}) {
  const notes = useQuery(enrollmentNoteQueries.list(scope, enrollmentId));
  const { data: session } = useQuery(sessionQuery());
  const viewer = session?.user;

  if (notes.isPending) return <NotesTabSkeleton />;

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,799fr)_minmax(0,321fr)]">
      {notes.isError ? (
        <p className="font-work text-sm text-text-error">
          {noteErrorMessage(notes.error)}
        </p>
      ) : notes.data.length === 0 ? (
        <div className="flex flex-col gap-1 rounded-lg bg-surface-default p-5 shadow-[0_1px_3px_rgb(0_0_0/0.15)]">
          <p className="text-lg/6 font-semibold text-text-primary">No notes yet</p>
          <p className="font-work text-sm text-text-secondary">
            Notes added about this student will show here.
          </p>
        </div>
      ) : (
        <ul className="flex min-w-0 flex-col gap-4">
          {notes.data.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              scope={scope}
              viewer={viewer}
              role={noteAuthorRole(note.authorId, viewer, knownRoles)}
            />
          ))}
        </ul>
      )}

      <aside className="flex items-start gap-3 rounded-xl bg-surface-brand p-5 shadow-[0_1px_3px_rgb(0_0_0/0.15)]">
        <InformationCircle className="size-5 shrink-0 text-icon-primary" />
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-text-primary">Visibility</p>
          <p className="font-work text-[13px]/[18px] text-text-secondary">
            Notes are only visible to admins, the student&apos;s mentor and
            their assigned instructors.
          </p>
        </div>
      </aside>
    </div>
  );
}

function NoteCard({
  note,
  scope,
  viewer,
  role,
}: {
  note: EnrollmentNote;
  scope: NotesScope;
  viewer: Viewer;
  role: string;
}) {
  const { title, text } = parseNoteBody(note.body);
  const heading = title && (
    <h3 className="text-lg/6 font-semibold text-text-primary">{title}</h3>
  );

  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-lg p-5 shadow-[0_1px_3px_rgb(0_0_0/0.15)]",
        note.isPinned ? "bg-surface-brand" : "bg-surface-default",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        {note.isPinned ? (
          <span className="flex h-7 items-center gap-1 rounded-full border border-border-info p-2 text-sm font-medium text-text-info">
            <Pin className="size-4" />
            Pinned
          </span>
        ) : (
          (heading ?? <span />)
        )}
        <NoteMenu note={note} title={title} scope={scope} viewer={viewer} />
      </div>

      {note.isPinned && heading}
      <p className="font-work text-sm whitespace-pre-line text-text-secondary">{text}</p>

      <div className="flex items-center gap-2.5">
        <PersonAvatar name={note.author.name} colorKey={note.author.id} size={32} />
        <div className="flex flex-col font-work">
          <p className="text-sm font-medium text-text-primary">{note.author.name}</p>
          <p className="text-[13px]/[18px] text-text-secondary">{role}</p>
        </div>
        <span aria-hidden className="mx-2.5 h-[38px] w-px bg-border-default" />
        <p className="font-work text-[13px]/[18px] text-text-muted">
          {formatNoteDate(note.createdAt)}
        </p>
      </div>
    </li>
  );
}

const itemClass =
  "flex cursor-pointer p-2 text-text-primary outline-none data-highlighted:bg-neutral-200";

function NoteMenu({
  note,
  title,
  scope,
  viewer,
}: {
  note: EnrollmentNote;
  title: string | null;
  scope: NotesScope;
  viewer: Viewer;
}) {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const { canEdit, canDelete } = notePermissions(note, viewer);
  const refresh = () => refreshEnrollmentNotes(queryClient, note.enrollmentId);

  const pin = useMutation({
    mutationFn: () => setEnrollmentNotePinned(scope, note.id, !note.isPinned),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: () => deleteEnrollmentNote(scope, note.id),
    onSuccess: () => {
      setDeleteOpen(false);
      return refresh();
    },
  });

  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          aria-label={`${title ?? "Note"} options`}
          className="flex size-8 shrink-0 items-center justify-center text-icon-primary"
        >
          <MoreHorizontal className="size-6" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner align="end" sideOffset={4} className="z-50">
            <Menu.Popup className="flex min-w-36 flex-col bg-surface-subtle p-2.5 font-work text-sm shadow-[0_1px_3px_rgb(0_0_0/0.15)] outline-none">
              <Menu.Item
                disabled={pin.isPending}
                onClick={() => pin.mutate()}
                className={itemClass}
              >
                {note.isPinned ? "Unpin note" : "Pin note"}
              </Menu.Item>
              {canEdit && (
                <Menu.Item onClick={() => setEditOpen(true)} className={itemClass}>
                  Edit note
                </Menu.Item>
              )}
              {canDelete && (
                <Menu.Item
                  onClick={() => {
                    remove.reset();
                    setDeleteOpen(true);
                  }}
                  className={cn(itemClass, "text-text-error")}
                >
                  Delete note
                </Menu.Item>
              )}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      {canEdit && (
        <NoteDialog
          scope={scope}
          enrollmentId={note.enrollmentId}
          note={note}
          open={editOpen}
          onOpenChange={setEditOpen}
        />
      )}
      <DeleteConfirmDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!remove.isPending) setDeleteOpen(open);
        }}
        itemName={title ?? "note"}
        isPending={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
      {(pin.isError || remove.isError) && (
        <SuccessToast
          tone="error"
          title={pin.isError ? "Couldn't update the pin" : "Couldn't delete the note"}
          message={noteErrorMessage(pin.error ?? remove.error)}
          onDismiss={() => {
            pin.reset();
            remove.reset();
          }}
        />
      )}
    </>
  );
}
