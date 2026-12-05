import { queryOptions } from "@tanstack/react-query";

import { api, type Envelope, type Paginated } from "@/lib/api";

export type AnnouncementStatus = "DRAFT" | "PUBLISHED";

export type AnnouncementAttachment = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  /** An API file path; open it with `apiFileHref`. */
  downloadUrl: string;
};

/** An announcement as `/announcements` returns it. */
export type Announcement = {
  id: string;
  title: string;
  /** Plain text; line breaks are kept. */
  description: string;
  status: AnnouncementStatus;
  /** A whole cohort, or one track in it. */
  scope: "COHORT" | "TRACK";
  cohortId: string;
  trackId: string | null;
  authorId: string;
  authorRole: "SUPERADMIN" | "INSTRUCTOR" | "MENTOR";
  author: { id: string; firstName: string; lastName: string; role: string };
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  links: { id: string; label: string | null; url: string }[];
  attachments: AnnouncementAttachment[];
};

/** Who an announcement goes to: a cohort, or one of its tracks. */
export type AnnouncementTarget = { cohortId: string; trackId: string | null };

export type CreateAnnouncementInput = AnnouncementTarget & {
  title: string;
  description: string;
};

/** The files the API accepts: PDF, Word, PowerPoint, Excel, ZIP, JPG, PNG and MP4. */
export const attachmentAccept = {
  photo: "image/jpeg,image/png",
  video: "video/mp4",
  file: ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip",
} as const;

/** Staff see everything published to them, plus their own drafts. */
async function listAnnouncements() {
  const items: Announcement[] = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const { data } = await api.get<Envelope<Paginated<Announcement>>>(
      "/announcements",
      { query: { includeDrafts: true, page, limit: 100 } },
    );
    items.push(...data.items);
    totalPages = data.totalPages;
  }
  return items;
}

export const announcementQueries = {
  all: () => ["announcements"] as const,
  list: () =>
    queryOptions({
      queryKey: [...announcementQueries.all(), "list"] as const,
      queryFn: listAnnouncements,
    }),
};

/** Creates a draft. */
export const createAnnouncement = async ({
  cohortId,
  trackId,
  ...rest
}: CreateAnnouncementInput) =>
  (
    await api.post<Envelope<Announcement>>("/announcements", {
      ...rest,
      cohortId,
      scope: trackId ? "TRACK" : "COHORT",
      ...(trackId ? { trackId } : {}),
    })
  ).data;

export function uploadAnnouncementAttachment(id: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return api.post<Envelope<AnnouncementAttachment>>(
    `/announcements/${id}/attachments`,
    form,
  );
}

export const publishAnnouncement = (id: string) =>
  api.post(`/announcements/${id}/publish`, {});

export const deleteAnnouncement = (id: string) =>
  api.delete(`/announcements/${id}`);

/** Names for the cohorts and tracks an announcement can go to, by id. */
export type AudienceNames = {
  cohorts: Map<string, string>;
  tracks: Map<string, string>;
};

/** "Cohort 2026" or "Design track · Cohort 2026" */
export function audienceLabel(target: AnnouncementTarget, names: AudienceNames) {
  const cohort = names.cohorts.get(target.cohortId) ?? "Cohort";
  if (!target.trackId) return cohort;
  return `${names.tracks.get(target.trackId) ?? "A"} track · ${cohort}`;
}

/** The Audience filter's value: "all", `cohort:<id>` or `track:<id>`. */
export type AudienceFilter = "all" | `cohort:${string}` | `track:${string}`;

export function matchesAudience(
  target: AnnouncementTarget,
  filter: AudienceFilter,
) {
  if (filter === "all") return true;
  if (filter.startsWith("track:")) return target.trackId === filter.slice(6);
  return target.cohortId === filter.slice(7);
}

/** "Jan 1, 2026 at 08:00 AM" */
export function publishedLabel(iso: string) {
  const date = new Date(iso);
  const day = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const time = date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${day} at ${time}`;
}

export const dateRanges = [
  { value: "all", label: "All time", days: null },
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "90d", label: "Last 90 days", days: 90 },
] as const;

export type DateRange = (typeof dateRanges)[number]["value"];

export function inDateRange(iso: string, range: DateRange, now = Date.now()) {
  const days = dateRanges.find((item) => item.value === range)!.days;
  return days === null || now - new Date(iso).getTime() <= days * 86_400_000;
}
