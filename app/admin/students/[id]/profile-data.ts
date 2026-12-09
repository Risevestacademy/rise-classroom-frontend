// PENDING-BACKEND: the admin API has no learning item,
// activity or assignment data for a student
// yet, so these tabs show the design's sample content until it does.

export type LearningItemStatus =
  "attended" | "absent" | "graded" | "pending" | "notSubmitted";

export type LearningItem = {
  id: string;
  title: string;
  kind: "liveClass" | "assignment";
  status: LearningItemStatus;
  date: string;
  /** The second line under the date: a time, or where the work stands. */
  note: { text: string; tone?: "warning" | "error" };
  /** Assignments only. */
  score?: string;
};

export type ActivityKind = "assignment" | "liveClass" | "checkIn" | "grade";

export const activityFilters = [
  { value: "all", label: "All activity" },
  { value: "assignment", label: "Assignments" },
  { value: "liveClass", label: "Live classes" },
  { value: "checkIn", label: "Check-ins" },
  { value: "grade", label: "Grades" },
] as const;

export const activityTimeline: {
  label: string;
  items: { time: string; title: string; detail: string; kind: ActivityKind }[];
}[] = [
  {
    label: "Today · Oct 18, 2026",
    items: [
      {
        time: "10:24 AM",
        title: "Assignment submitted",
        detail: "Design System Fundamentals · Module 2",
        kind: "assignment",
      },
      {
        time: "09:14 AM",
        title: "Weekly check-in submitted",
        detail: "Week 9",
        kind: "checkIn",
      },
    ],
  },
  {
    label: "Yesterday · Oct 17, 2026",
    items: [
      {
        time: "06:04 PM",
        title: "Attended live class",
        detail: "Via Rise Classroom",
        kind: "liveClass",
      },
      {
        time: "02:13 PM",
        title: "Watched live class recording",
        detail: "Module 1 · Week 7",
        kind: "liveClass",
      },
    ],
  },
];

export const activitySummary = [
  [
    { label: "Activities this week", value: "12", note: "Recorded events" },
    { label: "Last active", value: "10:44 AM", note: "Today" },
  ],
  [
    { label: "Assignment submitted", value: "3", note: "This week" },
    { label: "Live classes attended", value: "4", note: "This week" },
  ],
];
