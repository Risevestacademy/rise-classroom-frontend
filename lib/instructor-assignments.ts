import type {
  AssignmentSubmission,
  CurriculumAssignment,
  SubmissionStatus,
  SubmissionType,
} from "@/features/curriculum/types";

export type TabKey = "review" | "changes" | "reviewed" | "missed";

export type TabSetup = {
  label: string;
  /* Submission statuses that belong in this tab. */
  statuses: SubmissionStatus[];
  /* Ends the "4 submissions …" line above the table. */
  countLabel: string;
  /* Heading of the third column. */
  column: string;
  /* What the third column shows. */
  shows: "submittedAt" | "dueAt" | "grade";
  sort: (a: Row, b: Row) => number;
  empty: { title: string; description: string };
};

/* One line in the table: a student's submission on one assignment. */
export type Row = {
  key: string;
  title: string;
  student: string;
  /* Where it sits, e.g. "Frontend · Module 2". */
  context: string;
  submitAs: SubmissionType;
  dueAt: string | null;
  submittedAt: string | null;
  isLate: boolean;
  /* The score as shown, e.g. "8/10". */
  grade: string | null;
  badge: { label: string; status: "neutral" | "info" | "warning" | "error" | "success" };
  /* What the grading dialog needs to open it. */
  review: { assignment: CurriculumAssignment["assignment"]; moduleLabel: string; submissionId: string };
};

const oldest = (key: "submittedAt" | "dueAt") => (a: Row, b: Row) =>
  (a[key] ?? "￿").localeCompare(b[key] ?? "￿");
const newest = (key: "submittedAt" | "dueAt") => (a: Row, b: Row) =>
  (b[key] ?? "").localeCompare(a[key] ?? "");

/* The API's submission statuses grouped into the reviewer's four tabs. */
export const tabConfig: Record<TabKey, TabSetup> = {
  review: {
    label: "To review",
    statuses: ["SUBMITTED", "UNDER_REVIEW"],
    countLabel: "to review",
    column: "Submitted",
    shows: "submittedAt",
    /* Whoever has waited longest comes first. */
    sort: oldest("submittedAt"),
    empty: {
      title: "You’re all caught up",
      description: "Work your students hand in will appear here for you to review.",
    },
  },
  changes: {
    label: "Changes requested",
    statuses: ["CHANGES_REQUESTED"],
    countLabel: "waiting on changes",
    column: "Deadline",
    shows: "dueAt",
    sort: oldest("dueAt"),
    empty: {
      title: "No changes requested",
      description: "Submissions you send back for changes wait here until the student resubmits.",
    },
  },
  reviewed: {
    label: "Reviewed",
    statuses: ["GRADED", "REVIEWED"],
    countLabel: "reviewed",
    column: "Result",
    shows: "grade",
    sort: newest("submittedAt"),
    empty: {
      title: "Nothing reviewed yet",
      description: "Submissions you grade or review will appear here.",
    },
  },
  missed: {
    label: "Missed",
    statuses: ["MISSED"],
    countLabel: "missed",
    column: "Deadline",
    shows: "dueAt",
    sort: newest("dueAt"),
    empty: {
      title: "No missed work",
      description: "Assignments a student didn’t hand in by the deadline appear here.",
    },
  },
};

export const tabKeys = Object.keys(tabConfig) as TabKey[];

export function isTabKey(value: unknown): value is TabKey {
  return typeof value === "string" && value in tabConfig;
}

const badges: Partial<Record<SubmissionStatus, Row["badge"]>> = {
  SUBMITTED: { label: "Submitted", status: "info" },
  UNDER_REVIEW: { label: "Under review", status: "warning" },
  CHANGES_REQUESTED: { label: "Changes requested", status: "error" },
  GRADED: { label: "Graded", status: "success" },
  REVIEWED: { label: "Reviewed", status: "success" },
  MISSED: { label: "Missed", status: "error" },
};

/* "8/10", or just the score when there's no maximum. */
export function formatGrade(score: number | null, maxPoints: number | null | undefined) {
  if (score === null) return null;
  return maxPoints ? `${score}/${maxPoints}` : String(score);
}

/* One published assignment, its track and its submissions. */
export type AssignmentWithSubmissions = {
  item: CurriculumAssignment;
  trackName: string;
  submissions: AssignmentSubmission[];
};

/* Every student's submission in the tab, across the curricula, sorted for it. */
export function submissionRows(groups: AssignmentWithSubmissions[], tab: TabKey): Row[] {
  const { statuses, sort } = tabConfig[tab];
  return groups
    .flatMap(({ item, trackName, submissions }) =>
      submissions
        .filter((submission) => statuses.includes(submission.status))
        .map((submission): Row => ({
          key: `submission-${submission.id}`,
          title: item.assignment.title,
          student: submission.studentName,
          context: [trackName, `Module ${item.modulePosition}`].filter(Boolean).join(" · "),
          submitAs: item.assignment.submissionType,
          dueAt: item.assignment.dueAt,
          submittedAt: submission.submittedAt,
          isLate: submission.isLate,
          grade: formatGrade(submission.score, item.assignment.maxPoints),
          badge: badges[submission.status] ?? { label: submission.status, status: "neutral" },
          review: {
            assignment: item.assignment,
            moduleLabel: `Module ${item.modulePosition} - ${item.module.title}`,
            submissionId: submission.id,
          },
        })),
    )
    .sort(sort);
}
