import { describe, expect, it } from "vitest";

import {
  assignmentOutcomes,
  trackHealth,
  type AttendanceReport,
} from "@/lib/admin-engagement";
import type {
  EngagementAssignmentActivity,
  EngagementDay,
  EngagementSummary,
  StudentEngagement,
} from "@/lib/engagement";

function day(activities: Partial<EngagementAssignmentActivity>[], sessions = 0): EngagementDay {
  return {
    date: "2026-11-12",
    dayOfMonth: 12,
    withinCohort: true,
    classStatus: sessions ? "PRESENT" : "NO_CLASS",
    totalSessions: sessions,
    presentSessionCount: sessions,
    absentSessionCount: 0,
    sessions: [],
    assignments: {
      dueCount: 0,
      submittedCount: 0,
      missedCount: 0,
      reviewedCount: 0,
      activities: activities.map((activity) => ({
        assignmentId: "a1",
        title: "Assignment",
        kind: "DUE",
        occurredAt: "2026-11-12T00:00:00.000Z",
        submissionId: null,
        submissionStatus: null,
        score: null,
        maxScore: null,
        ...activity,
      })),
    },
  };
}

function student(userId: string, days: EngagementDay[], sessions = 0): StudentEngagement {
  return {
    student: { studentProfileId: `p-${userId}`, userId, name: userId, email: `${userId}@x.com` },
    scope: {} as StudentEngagement["scope"],
    summary: { totalSessions: sessions, sessionsPresent: sessions } as EngagementSummary,
    days,
  };
}

function report(sessionsHeld: number, absent: { userId: string; attended: number }[] = []) {
  return {
    summary: { sessionsHeld },
    attendanceTrend: [],
    absentStudents: absent.map(({ userId, attended }) => ({
      userId,
      sessionsHeld,
      sessionsAttended: attended,
      sessionsMissed: sessionsHeld - attended,
    })),
  } as unknown as AttendanceReport;
}

describe("assignmentOutcomes", () => {
  it("counts late work once, as submitted", () => {
    // The API sends both MISSED and SUBMITTED for an assignment handed in late.
    expect(
      assignmentOutcomes([
        day([{ kind: "MISSED", submissionStatus: "GRADED" }]),
        day([{ kind: "SUBMITTED", submissionStatus: "GRADED" }]),
      ]),
    ).toEqual({ submitted: 1, missed: 0 });
  });

  it("leaves out work that isn't due yet", () => {
    expect(assignmentOutcomes([day([{ kind: "DUE", submissionStatus: "ASSIGNED" }])])).toEqual({
      submitted: 0,
      missed: 0,
    });
  });
});

describe("trackHealth", () => {
  it("doesn't score attendance before 4 classes", () => {
    // Missed 1 of 3 classes and has no assignments: nothing to score yet.
    const [health] = trackHealth("t1", report(3, [{ userId: "u1", attended: 2 }]), [
      student("u1", []),
    ]);
    expect(health.attendance.rate).toBeCloseTo(66.67, 1);
    expect(health.score).toBeNull();
    expect(health.status).toBeNull();
  });

  it("averages attendance and assignments once both count", () => {
    const [health] = trackHealth("t1", report(4, [{ userId: "u1", attended: 1 }]), [
      student("u1", [
        day([{ kind: "SUBMITTED", submissionStatus: "SUBMITTED" }]),
        day([{ assignmentId: "a2", kind: "MISSED", submissionStatus: "MISSED" }]),
      ]),
    ]);
    // 25% attendance and 50% of assignments.
    expect(health.score).toBe(37.5);
    expect(health.status).toBe("atRisk");
  });

  it("counts every class as attended for students the report doesn't list", () => {
    const [health] = trackHealth("t1", report(5), [student("u1", [])]);
    expect(health.attendance).toEqual({ held: 5, attended: 5, rate: 100 });
    expect(health.status).toBe("onTrack");
  });
});
