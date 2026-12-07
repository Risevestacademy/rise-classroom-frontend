import { queryOptions, useQueries } from "@tanstack/react-query";

import type { StudentStatus } from "@/app/admin/cohorts/cohort-data";
import { api, type Envelope } from "@/lib/api";
import {
  atRiskThreshold,
  engagementQueries,
  type EngagementDay,
  type StudentEngagement,
} from "@/lib/engagement";

/*
 * PENDING-BACKEND: there's no all-time engagement yet, and /engagement is one
 * month per call (about 4s each). Until the backend adds it, a student's score
 * averages two halves:
 * - attendance for the whole cohort so far, from the attendance report;
 * - assignments this month, from /engagement.
 */

/** Below this many classes held, attendance isn't scored, as in the backend's own performance score. */
export const minimumSessions = 4;

/** At or above this a student is on track. */
export const onTrackThreshold = 70;

type AttendanceRow = {
  studentProfileId: string;
  userId: string;
  name: string;
  email: string;
  sessionsHeld: number;
  sessionsAttended: number;
  sessionsMissed: number;
  attendanceRate: number;
};

/** `GET /reports/attendance`: a track's TRACK_MEETING attendance, cohort to date. */
export type AttendanceReport = {
  summary: {
    attendanceRate: number;
    sessionsHeld: number;
    sessionsAttended: number;
    expectedAttendances: number;
    enrolledStudentCount: number;
    absentStudentCount: number;
  };
  attendanceTrend: {
    sessionId: string;
    sessionTitle: string;
    date: string;
    attendanceRate: number;
    presentCount: number;
    absentCount: number;
    enrolledCount: number;
  }[];
  /** Only students who missed at least one class; everyone else attended them all. */
  absentStudents: AttendanceRow[];
};

async function getAttendanceReport(cohortId: string, trackId: string) {
  const { data } = await api.get<Envelope<AttendanceReport>>("/reports/attendance", {
    query: { cohortId, trackId },
  });
  return data;
}

export const attendanceReportQueries = {
  track: (cohortId: string, trackId: string) =>
    queryOptions({
      queryKey: ["admin", "reports", "attendance", cohortId, trackId] as const,
      queryFn: () => getAttendanceReport(cohortId, trackId),
      enabled: Boolean(cohortId && trackId),
    }),
};

/* ------------------------------------------------------------- scoring */

const handedIn = new Set([
  "SUBMITTED",
  "UNDER_REVIEW",
  "CHANGES_REQUESTED",
  "ON_HOLD",
  "GRADED",
  "REVIEWED",
]);

/**
 * Each assignment counted once by its current status. The API can mark late
 * work both missed and submitted, and an assignment missed the day before it's
 * due, so its own counts can't be added up.
 */
export function assignmentOutcomes(days: EngagementDay[]) {
  const byAssignment = new Map<string, { status: string | null; missed: boolean }>();
  for (const day of days) {
    for (const activity of day.assignments.activities) {
      const known = byAssignment.get(activity.assignmentId);
      byAssignment.set(activity.assignmentId, {
        status: activity.submissionStatus ?? known?.status ?? null,
        missed: Boolean(known?.missed) || activity.kind === "MISSED",
      });
    }
  }
  let submitted = 0;
  let missed = 0;
  for (const { status, missed: wasMissed } of byAssignment.values()) {
    if (status && handedIn.has(status)) submitted += 1;
    else if (status === "MISSED" || wasMissed) missed += 1;
  }
  return { submitted, missed };
}

export type StudentHealth = {
  student: StudentEngagement["student"];
  trackId: string;
  attendance: { held: number; attended: number; rate: number | null };
  assignments: { submitted: number; missed: number; rate: number | null };
  /** Null when there's nothing to score yet. */
  score: number | null;
  status: StudentStatus | null;
  /** Had classes or assignments this month and did none of them. */
  inactive: boolean;
};

const percent = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : null);

export function statusFor(score: number | null): StudentStatus | null {
  if (score === null) return null;
  if (score < atRiskThreshold) return "atRisk";
  return score < onTrackThreshold ? "needsAttention" : "onTrack";
}

/** Every student on a track, from its attendance report and this month's engagement. */
export function trackHealth(
  trackId: string,
  report: AttendanceReport,
  month: StudentEngagement[],
): StudentHealth[] {
  const absences = new Map(report.absentStudents.map((row) => [row.userId, row]));
  return month.map(({ student, summary, days }) => {
    const row = absences.get(student.userId);
    const held = row?.sessionsHeld ?? report.summary.sessionsHeld;
    const attended = row?.sessionsAttended ?? held;
    const attendanceRate = percent(attended, held);

    const { submitted, missed } = assignmentOutcomes(days);
    const assignmentRate = percent(submitted, submitted + missed);

    // A rate from no classes or assignments is reported as 0, so it's left out
    // of the score, and so is attendance from too few classes to judge.
    const halves = [
      held >= minimumSessions ? attendanceRate : null,
      assignmentRate,
    ].filter((rate) => rate !== null);
    const score = halves.length
      ? halves.reduce((sum, rate) => sum + rate, 0) / halves.length
      : null;

    const hadWork = summary.totalSessions + submitted + missed > 0;
    return {
      student,
      trackId,
      attendance: { held, attended, rate: attendanceRate },
      assignments: { submitted, missed, rate: assignmentRate },
      score,
      status: statusFor(score),
      inactive: hadWork && summary.sessionsPresent === 0 && submitted === 0,
    };
  });
}

/** The average score of the students who have one, or null when nobody does. */
export function averageScore(students: StudentHealth[]) {
  const scores = students.flatMap((student) => (student.score === null ? [] : [student.score]));
  return scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null;
}

/** Students under the at-risk threshold, lowest first. */
export function atRisk(students: StudentHealth[]) {
  return students
    .filter((student) => student.status === "atRisk")
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
}

/**
 * Every student's health across a cohort's tracks: two requests per track,
 * one for the attendance report and one for this month's engagement.
 */
export function useCohortHealth(cohortId: string | undefined, trackIds: string[], enabled = true) {
  const ids = cohortId ? trackIds : [];
  const reports = useQueries({
    queries: ids.map((trackId) => ({
      ...attendanceReportQueries.track(cohortId!, trackId),
      enabled,
    })),
  });
  const months = useQueries({
    queries: ids.map((trackId) => ({
      ...engagementQueries.cohortTrack({ cohortId: cohortId!, trackId }),
      enabled,
    })),
  });

  const all = [...reports, ...months];
  const isPending = enabled && all.some((query) => query.isPending);
  const error = all.find((query) => query.error)?.error ?? null;
  const byTrack = new Map<string, StudentHealth[]>();
  if (enabled && !isPending && !error) {
    ids.forEach((trackId, index) => {
      byTrack.set(trackId, trackHealth(trackId, reports[index].data!, months[index].data!.students));
    });
  }
  const students = [...byTrack.values()].flat();
  return {
    isPending,
    error,
    byTrack,
    students,
    /** By user id, for looking up a row in a people table. */
    byUser: new Map(students.map((student) => [student.student.userId, student])),
    reports: reports.map((query) => query.data),
  };
}
