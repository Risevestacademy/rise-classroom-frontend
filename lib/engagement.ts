import { queryOptions } from "@tanstack/react-query";

import { api, type Envelope } from "@/lib/api";

/* Monthly engagement: a student's TRACK_MEETING attendance and assignment
   activity for one calendar month, day by day. */

export type EngagementClassStatus = "NO_CLASS" | "PRESENT" | "ABSENT";

export type EngagementSession = {
  sessionId: string;
  title: string;
  scheduledStartAt: string;
  actualStartedAt: string | null;
  actualEndedAt: string | null;
  status: "PRESENT" | "ABSENT";
  isQualified: boolean;
  attendancePercentage: number;
  totalConnectedSeconds: number;
  joinCount: number;
};

export type EngagementAssignmentActivity = {
  assignmentId: string;
  title: string;
  kind: "DUE" | "SUBMITTED" | "MISSED" | "REVIEWED";
  occurredAt: string;
  submissionId: string | null;
  submissionStatus: string | null;
  score: number | null;
  maxScore: number | null;
};

export type EngagementDay = {
  /* "2026-04-07" */
  date: string;
  dayOfMonth: number;
  withinCohort: boolean;
  classStatus: EngagementClassStatus;
  totalSessions: number;
  presentSessionCount: number;
  absentSessionCount: number;
  sessions: EngagementSession[];
  assignments: {
    dueCount: number;
    submittedCount: number;
    missedCount: number;
    reviewedCount: number;
    activities: EngagementAssignmentActivity[];
  };
};

export type EngagementSummary = {
  totalDaysInMonth: number;
  classDaysCount: number;
  noClassDaysCount: number;
  presentDaysCount: number;
  absentDaysCount: number;
  totalSessions: number;
  sessionsPresent: number;
  sessionsAbsent: number;
  attendanceRate: number;
  assignmentsDue: number;
  assignmentsSubmitted: number;
  assignmentsMissed: number;
  assignmentsReviewed: number;
  submissionRate: number;
  qualificationThresholdSeconds: number;
  presentThresholdPercentage: number;
};

export type StudentEngagement = {
  student: {
    studentProfileId: string;
    userId: string;
    name: string;
    email: string;
  };
  scope: {
    cohortId: string;
    cohortName: string;
    cohortStartDate: string;
    cohortEndDate: string;
    trackId: string;
    trackName: string;
    enrollmentId: string;
    month: string;
    monthStart: string;
    monthEnd: string;
    sessionType: "TRACK_MEETING";
  };
  summary: EngagementSummary;
  days: EngagementDay[];
};

export type CohortTrackEngagement = {
  scope: {
    cohortId: string;
    cohortName: string;
    trackId: string;
    trackName: string;
    month: string;
    monthStart: string;
    monthEnd: string;
    sessionType: "TRACK_MEETING";
  };
  students: StudentEngagement[];
};

export type MentorEngagement = {
  month: string;
  monthStart: string;
  monthEnd: string;
  mentees: StudentEngagement[];
};

export type EngagementParams = {
  /* "YYYY-MM"; the API defaults to the current UTC month. */
  month?: string;
  cohortId?: string;
  trackId?: string;
};

function searchFor(params: EngagementParams) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

/* The signed-in student's own month. */
export async function getMyEngagement(params: EngagementParams = {}) {
  const { data } = await api.get<Envelope<StudentEngagement>>(
    `/engagement/me${searchFor(params)}`,
  );
  return data;
}

/* One student's month. Superadmins, the student's instructors, their mentor
   and the student themselves can read it. `studentId` is the user id or the
   student profile id. */
export async function getStudentEngagement(
  studentId: string,
  params: EngagementParams = {},
) {
  const { data } = await api.get<Envelope<StudentEngagement>>(
    `/engagement/students/${studentId}${searchFor(params)}`,
  );
  return data;
}

/* Every enrolled student in a cohort's track, for instructors and
   superadmins. Both ids are needed. */
export async function getCohortTrackEngagement(
  params: EngagementParams & { cohortId: string; trackId: string },
) {
  const { data } = await api.get<Envelope<CohortTrackEngagement>>(
    `/engagement${searchFor(params)}`,
  );
  return data;
}

/* Every active mentee of the signed-in mentor. */
export async function getMentorEngagement(params: Pick<EngagementParams, "month"> = {}) {
  const { data } = await api.get<Envelope<MentorEngagement>>(
    `/engagement${searchFor(params)}`,
  );
  return data;
}

export const engagementKeys = {
  all: () => ["engagement"] as const,
  me: (params: EngagementParams) => ["engagement", "me", params] as const,
  student: (studentId: string, params: EngagementParams) =>
    ["engagement", "students", studentId, params] as const,
  cohortTrack: (params: EngagementParams) =>
    ["engagement", "cohort-track", params] as const,
  mentees: (params: Pick<EngagementParams, "month">) =>
    ["engagement", "mentees", params] as const,
};

export const engagementQueries = {
  me: (params: EngagementParams = {}) =>
    queryOptions({
      queryKey: engagementKeys.me(params),
      queryFn: () => getMyEngagement(params),
    }),

  student: (studentId: string, params: EngagementParams = {}) =>
    queryOptions({
      queryKey: engagementKeys.student(studentId, params),
      queryFn: () => getStudentEngagement(studentId, params),
      enabled: studentId.length > 0,
    }),

  mentees: (params: Pick<EngagementParams, "month"> = {}) =>
    queryOptions({
      queryKey: engagementKeys.mentees(params),
      queryFn: () => getMentorEngagement(params),
    }),

  cohortTrack: (params: EngagementParams & { cohortId: string; trackId: string }) =>
    queryOptions({
      queryKey: engagementKeys.cohortTrack(params),
      queryFn: () => getCohortTrackEngagement(params),
      enabled: Boolean(params.cohortId && params.trackId),
    }),
};

/* Whose month to load: the signed-in student's own, or a student someone
   else can see. The cohort and track pick an enrollment when the student has
   more than one. */
export type EngagementSource =
  | { kind: "me" }
  | { kind: "student"; studentId: string; cohortId?: string; trackId?: string };

export function engagementQuery(source: EngagementSource, month: string) {
  if (source.kind === "me") {
    const params = { month };
    return queryOptions<StudentEngagement, Error, StudentEngagement, readonly unknown[]>({
      queryKey: engagementKeys.me(params),
      queryFn: () => getMyEngagement(params),
    });
  }
  const { studentId, cohortId, trackId } = source;
  const params = { month, cohortId, trackId };
  return queryOptions<StudentEngagement, Error, StudentEngagement, readonly unknown[]>({
    queryKey: engagementKeys.student(studentId, params),
    queryFn: () => getStudentEngagement(studentId, params),
    enabled: studentId.length > 0,
  });
}

/* ------------------------------------------------------------- months */

/* A calendar month, with `month` 0-based like Date's. */
export type CalendarMonth = { year: number; month: number };

export function currentMonth(now = new Date()): CalendarMonth {
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
}

export function addMonths({ year, month }: CalendarMonth, offset: number): CalendarMonth {
  const date = new Date(Date.UTC(year, month + offset, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
}

/* The API's "YYYY-MM". */
export function monthParam({ year, month }: CalendarMonth) {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

/* "April 2026" */
export function monthLabel({ year, month }: CalendarMonth, style: "long" | "short" = "long") {
  return new Date(Date.UTC(year, month, 1)).toLocaleDateString("en-US", {
    month: style,
    year: "numeric",
    timeZone: "UTC",
  });
}

/* The API's month can run past the current one; it has nothing to show yet. */
export function isFutureMonth(target: CalendarMonth, now = new Date()) {
  const today = currentMonth(now);
  return target.year * 12 + target.month > today.year * 12 + today.month;
}

/* ------------------------------------------------------------ display */

/* How a student engaged on a day, from both halves of engagement: the live
   classes they attended or missed, and the assignments they handed in, had
   reviewed or missed. An assignment only falling due is neither. */
export type EngagementLevel = "engaged" | "partial" | "missed" | "none";

export const engagementLevels: EngagementLevel[] = ["engaged", "partial", "missed", "none"];

export const engagementLevelLabels: Record<EngagementLevel, string> = {
  engaged: "Engaged",
  partial: "Partly engaged",
  missed: "Missed",
  none: "No activity",
};

/* A day with only good signs is engaged, only bad ones missed, and a mix
   partly engaged. A day outside the cohort counts for nothing. */
export function dayEngagement(day: EngagementDay): EngagementLevel {
  if (!day.withinCohort) return "none";
  const { submittedCount, reviewedCount, missedCount } = day.assignments;
  const positive = day.presentSessionCount + submittedCount + reviewedCount;
  const negative = day.absentSessionCount + missedCount;
  if (positive > 0) return negative > 0 ? "partial" : "engaged";
  return negative > 0 ? "missed" : "none";
}

/* The rates below are 0-100 and worked out from the counts, so they don't
   depend on the scale of the API's own `attendanceRate` and
   `submissionRate`. Each is null when there was nothing to count. */

type Counts = Pick<
  EngagementSummary,
  "sessionsPresent" | "totalSessions" | "assignmentsSubmitted" | "assignmentsMissed"
>;

function percent(part: number, whole: number) {
  return whole > 0 ? (part / whole) * 100 : null;
}

/* The share of live class sessions attended. */
export function sessionRate(summary: Pick<Counts, "sessionsPresent" | "totalSessions">) {
  return percent(summary.sessionsPresent, summary.totalSessions);
}

/* Of the assignments settled this month, the share handed in rather than
   missed. */
export function submissionRate(
  summary: Pick<Counts, "assignmentsSubmitted" | "assignmentsMissed">,
) {
  return percent(
    summary.assignmentsSubmitted,
    summary.assignmentsSubmitted + summary.assignmentsMissed,
  );
}

/* Engagement as a whole: classes attended and assignments handed in, over
   every class held and every assignment settled. */
export function engagementRate(summary: Counts) {
  return percent(
    summary.sessionsPresent + summary.assignmentsSubmitted,
    summary.totalSessions + summary.assignmentsSubmitted + summary.assignmentsMissed,
  );
}

export function formatRate(rate: number | null | undefined) {
  return rate == null || Number.isNaN(rate) ? "--" : `${Math.round(rate)}%`;
}

/* "6:00 PM", in the viewer's time zone. */
export function formatSessionTime(value: string) {
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export const activityLabels: Record<EngagementAssignmentActivity["kind"], string> = {
  DUE: "Due",
  SUBMITTED: "Submitted",
  MISSED: "Missed",
  REVIEWED: "Reviewed",
};

/* A whole cohort's track for one month: every student's classes and
   assignments added up, and how many students missed a session. */
export function summarizeCohortTrack(engagement: CohortTrackEngagement) {
  const totals: Counts = {
    sessionsPresent: 0,
    totalSessions: 0,
    assignmentsSubmitted: 0,
    assignmentsMissed: 0,
  };
  let absentStudents = 0;
  for (const { summary } of engagement.students) {
    totals.sessionsPresent += summary.sessionsPresent;
    totals.totalSessions += summary.totalSessions;
    totals.assignmentsSubmitted += summary.assignmentsSubmitted;
    totals.assignmentsMissed += summary.assignmentsMissed;
    if (summary.sessionsAbsent > 0) absentStudents += 1;
  }
  return {
    ...totals,
    rate: sessionRate(totals),
    submissionRate: submissionRate(totals),
    engagementRate: engagementRate(totals),
    absentStudents,
    studentCount: engagement.students.length,
  };
}

/* The share of students present on each class day of the month, for the
   attendance trend chart. */
export function cohortTrackTrend(engagement: CohortTrackEngagement) {
  const byDate = new Map<string, { present: number; marked: number }>();
  for (const student of engagement.students) {
    for (const day of student.days) {
      if (!day.withinCohort || day.classStatus === "NO_CLASS") continue;
      const entry = byDate.get(day.date) ?? { present: 0, marked: 0 };
      entry.marked += 1;
      if (day.classStatus === "PRESENT") entry.present += 1;
      byDate.set(day.date, entry);
    }
  }
  return Array.from(byDate)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, { present, marked }]) => ({
      date: new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      rate: Math.round((present / marked) * 100),
    }));
}

/* ------------------------------------------------------------ at risk */

/* Below this engagement rate a student is flagged as at risk. */
export const atRiskThreshold = 50;

export type AtRiskStudent = {
  student: StudentEngagement["student"];
  summary: EngagementSummary;
  rate: number;
};

/* Students whose engagement this month is under the threshold, lowest
   first. Someone with nothing to count yet isn't flagged. A student in more
   than one of the lists, such as two tracks, is listed once at their lowest. */
export function atRiskStudents(students: StudentEngagement[]): AtRiskStudent[] {
  const byStudent = new Map<string, AtRiskStudent>();
  for (const { student, summary } of students) {
    const rate = engagementRate(summary);
    if (rate == null || rate >= atRiskThreshold) continue;
    const known = byStudent.get(student.userId);
    if (!known || rate < known.rate) byStudent.set(student.userId, { student, summary, rate });
  }
  return [...byStudent.values()].sort((a, b) => a.rate - b.rate);
}
