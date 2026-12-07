"use client";

import Image from "next/image";

import { PersonAvatar } from "@/components/PersonAvatar";
import {
  DetailsPanel,
  PanelField,
  PanelSection,
} from "@/components/platform-admin/DetailsPanel";
import { Badge } from "@/components/ui/badge";
import { shortDate } from "@/lib/calendar";
import {
  experienceRating,
  feedbackTypeLabels,
  type FeedbackRecord,
  type FeedbackType,
} from "@/lib/feedback";

const typeTones: Record<FeedbackType, "error" | "info" | "success"> = {
  REPORT_PROBLEM: "error",
  SUGGEST_IMPROVEMENT: "info",
  SHARE_EXPERIENCE: "success",
};

export function FeedbackTypeBadge({
  type,
}: {
  type: FeedbackType;
}): React.JSX.Element {
  return (
    <Badge variant="light" status={typeTones[type]}>
      {feedbackTypeLabels[type]}
    </Badge>
  );
}

/* The face and word for an experience rating, as the feedback form shows them. */
export function ExperienceRating({
  feedback,
}: {
  feedback: FeedbackRecord;
}): React.JSX.Element {
  const rating = experienceRating(feedback.overallExperience);
  if (!rating) return <>--</>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Image src={rating.image} alt="" width={16} height={16} className="shrink-0" />
      {rating.label}
    </span>
  );
}

const messageLabels: Record<FeedbackType, string> = {
  REPORT_PROBLEM: "Description",
  SUGGEST_IMPROVEMENT: "Suggestion",
  SHARE_EXPERIENCE: "What went well",
};

/* One feedback submission: who sent it, what it's about, and any screenshot. */
export function FeedbackDetailsPanel({
  feedback,
  onClose,
}: {
  feedback: FeedbackRecord | null;
  onClose: () => void;
}): React.JSX.Element {
  return (
    <DetailsPanel
      title="Feedback details"
      open={feedback !== null}
      onClose={onClose}
    >
      {feedback && <FeedbackBody feedback={feedback} />}
    </DetailsPanel>
  );
}

function FeedbackBody({ feedback }: { feedback: FeedbackRecord }) {
  const name = feedback.user?.name ?? "Unknown user";
  const isExperience = feedback.type === "SHARE_EXPERIENCE";

  return (
    <>
      <div className="flex items-center gap-3 border-b border-border-default py-4">
        <PersonAvatar name={name} colorKey={feedback.userId} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-work text-sm font-medium text-text-primary">
            {name}
          </p>
          <p className="truncate font-work text-xs text-text-secondary">
            {[feedback.user?.email, feedback.user?.role && roleLabel(feedback.user.role)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <FeedbackTypeBadge type={feedback.type} />
      </div>

      <PanelSection title="Feedback">
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          <PanelField
            label="Academy"
            value={feedback.organization?.name ?? "--"}
          />
          <PanelField
            label="Submitted on"
            value={shortDate(new Date(feedback.createdAt))}
            align="end"
          />
          <PanelField label="Topic" value={feedback.category ?? "--"} />
          {isExperience && (
            <PanelField
              label="Overall experience"
              value={<ExperienceRating feedback={feedback} />}
              align="end"
            />
          )}
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-work text-xs text-text-secondary">
            {messageLabels[feedback.type]}
          </span>
          <p className="rounded-lg bg-surface-default p-3 font-work text-sm wrap-break-word whitespace-pre-wrap text-text-primary">
            {feedback.description || "No comment left."}
          </p>
        </div>
      </PanelSection>

      {feedback.attachmentUrl && (
        <PanelSection title="Screenshot">
          <a
            href={feedback.attachmentUrl}
            target="_blank"
            rel="noreferrer"
            className="block overflow-hidden rounded-lg border border-border-default bg-surface-default"
          >
            {/* An upload on the image host, shown as it is. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={feedback.attachmentUrl}
              alt={`Screenshot attached by ${name}`}
              className="max-h-64 w-full object-contain"
            />
          </a>
        </PanelSection>
      )}
    </>
  );
}

/* "STUDENT" → "Student", "PLATFORM_ADMIN" → "Platform admin". */
function roleLabel(role: string) {
  const words = role.toLowerCase().split("_").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
