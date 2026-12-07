import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api, ApiError, type Envelope } from "@/lib/api";

/** A notification as `/notifications` returns it. */
export type StudentNotification = {
  id: string;
  title: string;
  body: string;
  /** Free-form on the API, e.g. "ASSIGNMENT_DUE", "ANNOUNCEMENT", "LIVE_CLASS". */
  type: string;
  /* What the notification is about, e.g. "ANNOUNCEMENT" and the announcement's id. */
  entityType?: string | null;
  entityId?: string | null;
  data?: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
};

export type StudentNotifications = {
  items: StudentNotification[];
  unreadCount: number;
};

/* Who can post one: the academy's super admin (the program coordinator), an instructor or a mentor. */
export type AnnouncementSenderRole = "SUPERADMIN" | "INSTRUCTOR" | "MENTOR";

export type AnnouncementAttachment = {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number | null;
};

export type AnnouncementLink = {
  id: string;
  /* Null when the sender left the label empty; show the address instead. */
  label: string | null;
  url: string;
};

export type Announcement = {
  id: string;
  title: string;
  /** Plain text; blank lines separate paragraphs. */
  body: string;
  sender: { id: string; name: string; role: AnnouncementSenderRole };
  /* The API has no pinning yet, so this is always false. */
  isPinned: boolean;
  isRead: boolean;
  links: AnnouncementLink[];
  attachments: AnnouncementAttachment[];
  /* When it was published. */
  createdAt: string;
};

export const senderRoleLabels: Record<AnnouncementSenderRole, string> = {
  SUPERADMIN: "Program coordinator",
  INSTRUCTOR: "Instructor",
  MENTOR: "Mentor",
};

export const NOTIFICATIONS_PATH = "/student/notifications";
export const ANNOUNCEMENTS_PATH = `${NOTIFICATIONS_PATH}?tab=announcements`;

export function announcementHref(id: string) {
  return `${NOTIFICATIONS_PATH}/announcements/${id}`;
}

/** Announcement notifications belong to the Announcements side of the page. */
export function isAnnouncementNotification(notification: StudentNotification) {
  return (
    notification.type.toUpperCase().includes("ANNOUNCEMENT") ||
    notification.entityType?.toUpperCase() === "ANNOUNCEMENT"
  );
}

/* The announcement a notification was sent for, if it was sent for one. */
function announcementIdOf(notification: StudentNotification): string | null {
  if (!isAnnouncementNotification(notification)) return null;
  const fromData = notification.data?.announcementId;
  return notification.entityId ?? (typeof fromData === "string" ? fromData : null);
}

/* ---------------------------------------------------------------- API */

async function getNotifications(): Promise<StudentNotifications> {
  const { data, metadata } = await api.get<
    Envelope<StudentNotification[]> & { metadata: { unreadCount: number } }
  >("/notifications", { query: { limit: 50 } });
  return { items: data, unreadCount: metadata.unreadCount };
}

function markNotificationRead(id: string) {
  return api.patch(`/notifications/${id}/read`);
}

function markAllNotificationsRead() {
  return api.patch("/notifications/read-all");
}

/* An announcement as `/announcements` returns it. */
type ApiAnnouncement = {
  id: string;
  title: string;
  description: string;
  authorRole: AnnouncementSenderRole;
  author: { id: string; firstName: string; lastName: string };
  publishedAt: string | null;
  createdAt: string;
  links: AnnouncementLink[];
  attachments: {
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    downloadUrl: string;
  }[];
};

type ApiAnnouncementPage = {
  items: ApiAnnouncement[];
  page: number;
  totalPages: number;
};

/* Downloads need the student's session cookie, so a backend path goes through
   the same proxy as every other API call. */
function downloadHref(downloadUrl: string) {
  if (/^https?:\/\//.test(downloadUrl)) return downloadUrl;
  const base = process.env.NEXT_PUBLIC_API_URL ?? "/api/backend";
  const path = downloadUrl.replace(/^\/api\/v1(?=\/)/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/* Read state comes from each announcement's inbox notification, so it's false
   here and filled in by `useAnnouncements`. */
function toAnnouncement(item: ApiAnnouncement): Announcement {
  return {
    id: item.id,
    title: item.title,
    body: item.description,
    sender: {
      id: item.author.id,
      name: `${item.author.firstName} ${item.author.lastName}`.trim(),
      role: item.authorRole,
    },
    isPinned: false,
    isRead: false,
    links: item.links ?? [],
    attachments: (item.attachments ?? []).map((file) => ({
      id: file.id,
      name: file.fileName,
      url: downloadHref(file.downloadUrl),
      mimeType: file.mimeType,
      size: file.sizeBytes ?? null,
    })),
    createdAt: item.publishedAt ?? item.createdAt,
  };
}

const announcementPageLimit = 100;

/* Every published announcement the student can see, newest first. The
   Announcements tab filters and counts the whole list, so every page is read. */
async function getAnnouncements(): Promise<Announcement[]> {
  const items: ApiAnnouncement[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const { data } = await api.get<Envelope<ApiAnnouncementPage>>("/announcements", {
      query: { page, limit: announcementPageLimit },
    });
    items.push(...data.items);
    totalPages = data.totalPages;
    page += 1;
  } while (page <= totalPages);
  return items
    .map(toAnnouncement)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* Null when it's gone or not the student's to see. */
async function getAnnouncement(id: string): Promise<Announcement | null> {
  try {
    const { data } = await api.get<Envelope<ApiAnnouncement>>(`/announcements/${id}`);
    return toAnnouncement(data);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
      return null;
    }
    throw error;
  }
}

export const studentNotificationKeys = {
  notifications: () => ["student", "notifications"] as const,
  announcements: () => ["student", "announcements"] as const,
  announcement: (id: string) => ["student", "announcements", id] as const,
};

export const studentNotificationQueries = {
  notifications: () =>
    queryOptions({
      queryKey: studentNotificationKeys.notifications(),
      queryFn: getNotifications,
      staleTime: 60_000,
    }),
  announcements: () =>
    queryOptions({
      queryKey: studentNotificationKeys.announcements(),
      queryFn: getAnnouncements,
      staleTime: 60_000,
    }),
  announcement: (id: string) =>
    queryOptions({
      queryKey: studentNotificationKeys.announcement(id),
      queryFn: () => getAnnouncement(id),
    }),
};

/* -------------------------------------------------------------- hooks */

/** The student's notifications and a way to mark them read. */
export function useStudentNotifications() {
  const queryClient = useQueryClient();
  const query = useQuery(studentNotificationQueries.notifications());
  const notifications = query.data?.items ?? [];
  const queryKey = studentNotificationKeys.notifications();

  /* Marks them read straight away; a failed save reloads the real state. */
  const mutation = useMutation({
    mutationFn: (id?: string) =>
      id ? markNotificationRead(id) : markAllNotificationsRead(),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<StudentNotifications>(
        queryKey,
        (current) =>
          current && {
            items: current.items.map((item) =>
              id === undefined || item.id === id
                ? { ...item, isRead: true }
                : item,
            ),
            unreadCount: id ? Math.max(0, current.unreadCount - 1) : 0,
          },
      );
    },
    onError: () => queryClient.invalidateQueries({ queryKey }),
  });

  function markRead(id?: string) {
    if (id && notifications.find((item) => item.id === id)?.isRead) return;
    if (!id && notifications.every((item) => item.isRead)) return;
    mutation.mutate(id);
  }

  return {
    notifications,
    unreadCount: query.data?.unreadCount ?? 0,
    isPending: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    markRead,
  };
}

/* Each announcement's inbox notification, by announcement id. */
function notificationsByAnnouncement(notifications: StudentNotification[]) {
  const byAnnouncement = new Map<string, StudentNotification>();
  for (const notification of notifications) {
    const id = announcementIdOf(notification);
    if (id && !byAnnouncement.has(id)) byAnnouncement.set(id, notification);
  }
  return byAnnouncement;
}

/**
 * Announcements for the student's cohort and track, and a way to mark them
 * read. An announcement has no read state of its own: publishing one sends
 * each student an inbox notification, and that notification's read state is
 * the announcement's. One without a notification in the student's recent
 * inbox counts as read, so it never shows as new forever.
 */
export function useAnnouncements() {
  const query = useQuery(studentNotificationQueries.announcements());
  const inbox = useStudentNotifications();
  const linked = notificationsByAnnouncement(inbox.notifications);
  const announcements = (query.data ?? []).map((item) => ({
    ...item,
    isRead: linked.get(item.id)?.isRead ?? true,
  }));

  /* Without an id, `useStudentNotifications().markRead()` already marks everything read. */
  function markRead(id?: string) {
    if (id === undefined) return;
    const notification = linked.get(id);
    if (notification && !notification.isRead) inbox.markRead(notification.id);
  }

  return {
    announcements,
    unreadCount: announcements.filter((item) => !item.isRead).length,
    isPending: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    markRead,
  };
}

/* One announcement, with its read state from its inbox notification. */
export function useAnnouncement(id: string) {
  const query = useQuery(studentNotificationQueries.announcement(id));
  const inbox = useStudentNotifications();
  const notification = notificationsByAnnouncement(inbox.notifications).get(id);
  const announcement = query.data && {
    ...query.data,
    isRead: notification?.isRead ?? true,
  };

  function markRead() {
    if (notification && !notification.isRead) inbox.markRead(notification.id);
  }

  return { query, announcement, markRead };
}

/* ------------------------------------------------------------ display */

const DAY_MS = 86_400_000;

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export type DayGroup = "Today" | "Yesterday" | "Earlier";

export function dayGroupFor(date: string, now = new Date()): DayGroup {
  const days = Math.round(
    (startOfDay(now).getTime() - startOfDay(new Date(date)).getTime()) / DAY_MS,
  );
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return "Earlier";
}

/** Today, Yesterday and Earlier, in that order, leaving out empty ones. */
export function groupByDay<T extends { createdAt: string }>(
  items: T[],
  now = new Date(),
) {
  const groups: { label: DayGroup; items: T[] }[] = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "Earlier", items: [] },
  ];
  for (const item of items) {
    groups.find((group) => group.label === dayGroupFor(item.createdAt, now))!
      .items.push(item);
  }
  return groups.filter((group) => group.items.length > 0);
}

/** "Sep 22" */
export function formatShortDate(date: string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/** "Sep 24, 4:12 PM" */
export function formatDateTime(date: string) {
  const value = new Date(date);
  return `${formatShortDate(date)}, ${value.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

/** "2h ago" today, "Yesterday", then "Sep 22". */
export function notificationTime(date: string, now = new Date()) {
  const group = dayGroupFor(date, now);
  if (group === "Yesterday") return "Yesterday";
  if (group === "Earlier") return formatShortDate(date);
  const minutes = Math.floor((now.getTime() - new Date(date).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

/** "2h", "1d", "3w" — the popover's compact time. */
export function compactTime(date: string, now = new Date()) {
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - new Date(date).getTime()) / 60_000),
  );
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return `${Math.floor(days / 7)}w`;
}
