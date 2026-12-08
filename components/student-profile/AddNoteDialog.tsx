"use client";

import * as React from "react";
import { Field } from "@base-ui/react/field";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Add01 } from "@/assets/icons";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import {
  composeNoteBody,
  createEnrollmentNote,
  noteErrorMessage,
  parseNoteBody,
  refreshEnrollmentNotes,
  updateEnrollmentNote,
  type EnrollmentNote,
  type NotesScope,
} from "@/lib/enrollment-notes";

/** The Notes tab's Add Note button and the form it opens. */
export function AddNoteDialog({
  scope,
  enrollmentId,
}: {
  scope: NotesScope;
  enrollmentId: string;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Button
        size="medium"
        className="shrink-0 gap-2"
        disabled={!enrollmentId}
        onClick={() => setOpen(true)}
      >
        <Add01 className="size-[18px]" />
        Add Note
      </Button>
      <NoteDialog
        scope={scope}
        enrollmentId={enrollmentId}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

/** Adds a note, or edits `note` when given. */
export function NoteDialog({
  scope,
  enrollmentId,
  note,
  open,
  onOpenChange,
}: {
  scope: NotesScope;
  enrollmentId: string;
  note?: EnrollmentNote;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[512px]">
        {open && (
          <NoteForm
            scope={scope}
            enrollmentId={enrollmentId}
            note={note}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function NoteForm({
  scope,
  enrollmentId,
  note,
  onClose,
}: {
  scope: NotesScope;
  enrollmentId: string;
  note?: EnrollmentNote;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const initial = note ? parseNoteBody(note.body) : null;
  const [title, setTitle] = React.useState(initial?.title ?? "");
  const [text, setText] = React.useState(initial?.text ?? "");

  const save = useMutation({
    mutationFn: () => {
      const body = composeNoteBody(title, text);
      return note
        ? updateEnrollmentNote(scope, note.id, body)
        : createEnrollmentNote(scope, enrollmentId, body);
    },
    onSuccess: () => {
      onClose();
      return refreshEnrollmentNotes(queryClient, enrollmentId);
    },
  });

  const editing = Boolean(note);
  const unchanged =
    editing && title.trim() === (initial?.title ?? "") && text.trim() === initial?.text.trim();

  return (
    <div className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle className="text-2xl font-semibold text-text-primary">
          {editing ? "Edit note" : "Add note"}
        </DialogTitle>
        <DialogDescription className="font-work text-sm text-text-secondary">
          {editing ? "Update this internal note" : "Add an internal note about this student"}
        </DialogDescription>
      </DialogHeader>

      <FormField
        label="Title"
        required
        inputProps={{
          placeholder: "e.g Needs additional support with API concepts",
          value: title,
          onChange: (event) => setTitle(event.target.value.replace(/\n/g, " ")),
          leadingIcon: null,
        }}
      />

      <Field.Root className="flex flex-col gap-1">
        <Label required>Note</Label>
        <Textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="What should other admins and mentors know?"
          className="min-h-[120px]"
        />
      </Field.Root>

      {save.isError && (
        <p role="alert" className="font-work text-sm text-text-error">
          {noteErrorMessage(save.error)}
        </p>
      )}

      <DialogFooter className="mt-0 gap-4 sm:justify-end">
        <Button variant="secondary" size="lg" disabled={save.isPending} onClick={onClose}>
          Back
        </Button>
        <Button
          size="lg"
          disabled={!title.trim() || !text.trim() || unchanged || save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Saving…" : editing ? "Save changes" : "Add note"}
        </Button>
      </DialogFooter>
    </div>
  );
}
