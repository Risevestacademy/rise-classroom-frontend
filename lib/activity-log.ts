export const activityCategories = [
  { value: "student", label: "Student", tab: "Students" },
  { value: "instructor", label: "Instructor", tab: "Instructors" },
  { value: "curriculum", label: "Curriculum", tab: "Curriculum" },
  { value: "assignment", label: "Assignment", tab: "Assignment" },
  { value: "live-session", label: "Live session", tab: "Live session" },
] as const;

export type ActivityCategory = (typeof activityCategories)[number]["value"];

/** Reads as "{actor} {action} {target}", with the names in the primary colour. */
export type ActivityLogEntry = {
  id: string;
  category: ActivityCategory;
  actor: { id: string; name: string; avatarUrl?: string | null };
  action: string;
  target?: string;
  /** Quoted under the row, e.g. the text of a note. */
  note?: string;
  at: string;
};

export type ActivityDay = { label: string; entries: ActivityLogEntry[] };

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** "Today · Oct 18, 2026", "Yesterday · Oct 17, 2026", then "Thursday · Oct 16, 2026". */
export function activityDayLabel(date: Date, now: Date) {
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  const day =
    days === 0
      ? "Today"
      : days === 1
        ? "Yesterday"
        : date.toLocaleDateString("en-US", { weekday: "long" });
  const full = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${day} · ${full}`;
}

export function activityTime(at: string) {
  return new Date(at).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Newest first, one group per local day. */
export function groupActivityByDay(
  entries: readonly ActivityLogEntry[],
  now: Date,
): ActivityDay[] {
  const groups = new Map<number, ActivityDay>();
  const sorted = [...entries].sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  );
  for (const entry of sorted) {
    const date = new Date(entry.at);
    const key = startOfDay(date);
    const group = groups.get(key) ?? { label: activityDayLabel(date, now), entries: [] };
    group.entries.push(entry);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/**
 * PENDING-BACKEND: the API has no activity feed. Placeholder entries, dated
 * relative to `now`, so the page matches the design until it does.
 */
export function activityLogMock(now: number): ActivityLogEntry[] {
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  const day = 24 * 60;
  return [
    {
      id: "act-1",
      category: "student",
      actor: { id: "u-david", name: "David Orobosa" },
      action: "added a note to",
      target: "Seyi Wakil’s profile",
      note: "Seyi is finding it challenging to grasp API integration concepts. Recommended assigning additional resources and a follow up session.",
      at: ago(12),
    },
    {
      id: "act-2",
      category: "assignment",
      actor: { id: "u-chijioke", name: "Chijioke" },
      action: "created an assignment",
      at: ago(48),
    },
    {
      id: "act-3",
      category: "curriculum",
      actor: { id: "u-admin", name: "Admin" },
      action: "created a new curriculum",
      note: "Frontend Track Curriculum",
      at: ago(95),
    },
    {
      id: "act-4",
      category: "live-session",
      actor: { id: "u-grace", name: "Grace Okafor" },
      action: "scheduled a live session",
      note: "Weekly Frontend Standup",
      at: ago(day + 30),
    },
    {
      id: "act-5",
      category: "assignment",
      actor: { id: "u-chijioke", name: "Chijioke" },
      action: "created an assignment",
      at: ago(day + 120),
    },
    {
      id: "act-6",
      category: "instructor",
      actor: { id: "u-admin", name: "Admin" },
      action: "invited",
      target: "Tolu Adebayo",
      note: "Instructor, Backend track",
      at: ago(2 * day + 60),
    },
    {
      id: "act-7",
      category: "student",
      actor: { id: "u-admin", name: "Admin" },
      action: "enrolled",
      target: "Amaka Eze in the Design track",
      at: ago(2 * day + 240),
    },
  ];
}
