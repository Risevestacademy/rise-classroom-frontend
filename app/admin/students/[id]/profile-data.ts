// PENDING-BACKEND: the admin API has no learning item,
// activity, assignment or notes data for a student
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

export const profileNotes: {
  id: string;
  title: string;
  body: string;
  author: string;
  role: string;
  date: string;
  pinned: boolean;
}[] = [
  {
    id: "n1",
    title: "Needs additional support with API concepts",
    body: "Seyi is finding it challenging to grasp API integration concepts. Recommended assigning additional resources and a follow up session.",
    author: "David Orobosa",
    role: "Mentor",
    date: "Sep 28, 2026",
    pinned: true,
  },
  {
    id: "n2",
    title: "Great Progress on UI project",
    body: "Seyi showed significant improvement in the recent UI project review. Demonstrated strong problem-solving skills and good attention to detail.",
    author: "Aishat Lawal",
    role: "Instructor",
    date: "Sep 28, 2026",
    pinned: false,
  },
];
