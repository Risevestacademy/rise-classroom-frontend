"use client";

import * as React from "react";
import { Field } from "@base-ui/react/field";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";

import {
  Add01,
  ArrowDown01,
  Attachment,
  Image01,
  Rows,
  UserMultiple,
  Video,
} from "@/assets/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { SelectInput } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  announcementQueries,
  attachmentAccept,
  createAnnouncement,
  publishAnnouncement,
  uploadAnnouncementAttachment,
} from "@/lib/announcements";
import { formatFileSize } from "@/lib/utils";

const attachmentKinds = [
  { label: "Photo", accept: attachmentAccept.photo, icon: Image01 },
  { label: "Video", accept: attachmentAccept.video, icon: Video },
  { label: "File", accept: attachmentAccept.file, icon: Attachment },
] as const;

// The Cohort and Audience fields aren't base-ui Fields, so they use a
// plain label styled like <Label>, without its "(Optional)" marker.
const labelClass = "flex items-center gap-1 py-0.5 text-sm font-medium text-text-primary";

const chevron = <ArrowDown01 className="size-4" />;

type Option = { value: string; label: string };

/** The cohorts and tracks the sender may announce to. */
export type AudienceOptions = {
  cohorts: Option[];
  tracksFor: (cohortId: string) => Option[];
  /** Admins can send to a whole cohort; mentors only to their tracks. */
  wholeCohort: boolean;
  defaultCohortId?: string;
};

const WHOLE_COHORT = "cohort";

/** The New announcement button and the form it opens. */
export function CreateAnnouncementDialog({
  audience,
  onSaved,
}: {
  audience: AudienceOptions;
  onSaved: (message: string) => void;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button size="medium" className="shrink-0" onClick={() => setOpen(true)}>
        <Add01 className="size-4.5" />
        New announcement
      </Button>

      <DialogContent className="w-151 p-6 sm:p-6">
        {open && (
          <AnnouncementForm
            audience={audience}
            onCancel={() => setOpen(false)}
            onSaved={(message) => {
              onSaved(message);
              setOpen(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AnnouncementForm({
  audience,
  onCancel,
  onSaved,
}: {
  audience: AudienceOptions;
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = React.useState("");
  const [content, setContent] = React.useState("");
  const [cohortId, setCohortId] = React.useState(
    audience.defaultCohortId ??
      (audience.cohorts.length === 1 ? audience.cohorts[0].value : ""),
  );
  const tracks = cohortId ? audience.tracksFor(cohortId) : [];
  const [target, setTarget] = React.useState("");
  const audienceOptions = [
    ...(audience.wholeCohort ? [{ value: WHOLE_COHORT, label: "Whole cohort" }] : []),
    ...tracks.map((track) => ({ value: track.value, label: `${track.label} track` })),
  ];
  // With one choice there's nothing to pick.
  const audienceValue =
    target || (audienceOptions.length === 1 ? audienceOptions[0].value : "");
  const [files, setFiles] = React.useState<File[]>([]);

  const save = useMutation({
    mutationFn: async (publish: boolean) => {
      const draft = await createAnnouncement({
        title: title.trim(),
        description: content.trim(),
        cohortId,
        trackId: audienceValue === WHOLE_COHORT ? null : audienceValue,
      });
      const failed: string[] = [];
      for (const file of files) {
        await uploadAnnouncementAttachment(draft.id, file).catch(() =>
          failed.push(file.name),
        );
      }
      // Without every file it's kept as a draft, so nothing goes out incomplete.
      if (publish && failed.length === 0) await publishAnnouncement(draft.id);
      return { published: publish && failed.length === 0, failed };
    },
    onSuccess: ({ published, failed }) => {
      void queryClient.invalidateQueries({ queryKey: announcementQueries.all() });
      onSaved(
        failed.length > 0
          ? `Saved as a draft, but ${failed.join(", ")} couldn't be attached.`
          : published
            ? "Announcement published."
            : "Saved as a draft.",
      );
    },
  });

  const canSave = Boolean(
    title.trim() && content.trim() && cohortId && audienceValue && !save.isPending,
  );

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(true);
      }}
    >
      <DialogHeader className="min-h-10 justify-center">
        <DialogTitle className="text-lg font-semibold text-text-primary">
          Create announcement
        </DialogTitle>
      </DialogHeader>

      <FormField
        label="Title"
        required
        inputProps={{
          placeholder: "Enter a clear and concise title",
          value: title,
          maxLength: 255,
          onChange: (event) => setTitle(event.target.value),
          leadingIcon: null,
        }}
      />

      <Field.Root className="flex flex-col gap-1">
        <Label required>Content</Label>
        <Textarea
          value={content}
          maxLength={10000}
          onChange={(event) => setContent(event.target.value)}
          placeholder="Write your announcement"
          className="min-h-19 text-[13px]/4.5"
        />
      </Field.Root>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="announcement-cohort" className={labelClass}>
            Cohort <span className="text-text-error">*</span>
          </label>
          <SelectInput
            id="announcement-cohort"
            value={cohortId}
            onChange={(value) => {
              setCohortId(value);
              setTarget("");
            }}
            options={audience.cohorts}
            placeholder="Select a cohort"
            leadingIcon={<Rows />}
            className="h-9 px-2.5"
            chevron={chevron}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="announcement-audience" className={labelClass}>
            Audience <span className="text-text-error">*</span>
          </label>
          <SelectInput
            id="announcement-audience"
            value={audienceValue}
            onChange={setTarget}
            options={audienceOptions}
            placeholder={cohortId ? "Select an audience" : "Pick a cohort first"}
            disabled={!cohortId}
            leadingIcon={<UserMultiple />}
            className="h-9 px-2.5"
            chevron={chevron}
          />
        </div>
      </div>

      <Attachments files={files} onChange={setFiles} />

      {save.isError && (
        <p role="alert" className="text-sm text-text-error">
          {save.error.message}
        </p>
      )}

      <DialogFooter className="mt-0 gap-4 sm:justify-end">
        <Button type="button" variant="secondary" size="lg" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          disabled={!canSave}
          onClick={() => save.mutate(false)}
        >
          Save as draft
        </Button>
        <Button type="submit" size="lg" disabled={!canSave}>
          {save.isPending ? "Saving…" : "Publish now"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function Attachments({
  files,
  onChange,
}: {
  files: File[];
  onChange: (files: File[]) => void;
}) {
  const inputs = React.useRef<Record<string, HTMLInputElement | null>>({});

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-text-primary">
        <span className="font-medium">Attachments</span> (optional)
      </p>

      <div className="flex flex-wrap gap-3">
        {attachmentKinds.map(({ label, accept, icon: Icon }) => (
          <React.Fragment key={label}>
            <button
              type="button"
              onClick={() => inputs.current[label]?.click()}
              className="flex h-9.5 items-center gap-1 rounded-lg border border-border-default bg-white px-3 text-sm font-medium text-text-secondary transition-colors hover:border-border-strong hover:bg-surface-subtle focus-visible:border-border-focus focus-visible:outline-none"
            >
              <Icon className="size-4" />
              {label}
            </button>
            <input
              ref={(node) => {
                inputs.current[label] = node;
              }}
              type="file"
              accept={accept}
              multiple
              hidden
              aria-label={`Attach ${label.toLowerCase()}`}
              onChange={(event) => {
                onChange([...files, ...Array.from(event.target.files ?? [])]);
                event.target.value = "";
              }}
            />
          </React.Fragment>
        ))}
      </div>

      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border-default bg-white py-1.5 pr-1.5 pl-2.5 text-xs"
            >
              <span className="truncate font-medium text-text-primary">
                {file.name}
              </span>
              <span className="shrink-0 text-text-muted">
                {formatFileSize(file.size)}
              </span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                className="flex size-5 items-center justify-center rounded text-icon-muted hover:bg-surface-subtle"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
