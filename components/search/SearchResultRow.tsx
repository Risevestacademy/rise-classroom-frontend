import * as React from "react";
import Link from "next/link";

import {
  Assignments,
  BookOpen01,
  Cohorts,
  File01,
  Lesson,
  Mentor,
  Mortarboard,
  Structure01,
  Teacher,
  Track,
  UserMultiple,
  UserQuestion,
  Video02,
} from "@/assets/icons";
import { PersonAvatar } from "@/components/PersonAvatar";
import {
  highlightParts,
  kindLabels,
  type SearchResult,
  type SearchResultKind,
} from "@/lib/search";
import { cn } from "@/lib/utils";

const kindIcons: Record<
  SearchResultKind,
  React.ComponentType<{ className?: string }>
> = {
  student: UserMultiple,
  instructor: Teacher,
  mentor: Mentor,
  cohort: Cohorts,
  track: Track,
  curriculum: Structure01,
  module: BookOpen01,
  lesson: Lesson,
  assignment: Assignments,
  resource: File01,
  session: Video02,
  academy: Mortarboard,
  application: UserQuestion,
};

const statusTones: Record<string, string> = {
  Live: "text-text-success",
  Suspended: "text-text-error",
  Invited: "text-text-warning",
  Draft: "text-text-warning",
  Ended: "text-text-secondary",
  Locked: "text-text-secondary",
  "Awaiting set-up": "text-text-warning",
  New: "text-brand-primary",
  Pending: "text-text-warning",
  Approved: "text-text-success",
  Declined: "text-text-error",
};

const isPerson = (kind: SearchResultKind) =>
  kind === "student" || kind === "instructor" || kind === "mentor";

/** `text` with the words matching the query picked out. */
export function Highlighted({ text, query }: { text: string; query: string }) {
  return highlightParts(text, query).map((part, index) =>
    part.match ? (
      <mark
        key={index}
        className="rounded-[2px] bg-surface-brand font-semibold text-text-primary"
      >
        {part.text}
      </mark>
    ) : (
      <React.Fragment key={index}>{part.text}</React.Fragment>
    ),
  );
}

export function SearchResultIcon({
  result,
  size = 40,
}: {
  result: SearchResult;
  size?: 32 | 40;
}) {
  if (isPerson(result.kind)) {
    return (
      <PersonAvatar
        name={result.title}
        src={result.image}
        colorKey={result.id}
        size={size}
      />
    );
  }
  const Icon = kindIcons[result.kind];
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg bg-surface-brand text-icon-brand",
        size === 40 ? "size-10" : "size-8",
      )}
    >
      <Icon className={size === 40 ? "size-5" : "size-4"} />
    </span>
  );
}

export function SearchStatus({ status }: { status?: string }) {
  if (!status) return null;
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-full bg-surface-brand px-2 font-work text-xs font-medium",
        statusTones[status] ?? "text-text-secondary",
      )}
    >
      {status}
    </span>
  );
}

/** A result on the search page: icon, highlighted title, where it is and its state. */
export function SearchResultRow({
  result,
  query,
  onSelect,
}: {
  result: SearchResult;
  query: string;
  onSelect?: () => void;
}) {
  return (
    <Link
      href={result.href}
      onClick={onSelect}
      className="flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-surface-subtle focus-visible:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-border-focus"
    >
      <SearchResultIcon result={result} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-work text-sm font-medium text-text-primary">
          <Highlighted text={result.title} query={query} />
        </span>
        <span className="truncate font-work text-[13px]/[18px] text-text-secondary">
          {result.subtitle}
        </span>
      </span>
      <SearchStatus status={result.status} />
      <span className="hidden shrink-0 font-work text-xs text-text-muted sm:inline">
        {kindLabels[result.kind]}
      </span>
    </Link>
  );
}
