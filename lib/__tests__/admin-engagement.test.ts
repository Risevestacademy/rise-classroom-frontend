import { describe, expect, it } from "vitest";

import {
  allTimeOutcomes,
  assignmentOutcomes,
  trackHealth,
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

function allTime(
  userId: string,
  { held = 0, present = 0, due = 0, submitted = 0, missed = 0 } = {},
): StudentEngagement {
  return {
    ...student(userId, []),
    summary: {
      totalSessions: held,
      sessionsPresent: present,
      assignmentsDue: due,
      assignmentsSubmitted: submitted,
      assignmentsMissed: missed,
    } as EngagementSummary,
  };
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

describe("allTimeOutcomes", () => {
  it("caps missed at what wasn't handed in", () => {
    // Late work is counted both missed and submitted, and due includes work not due yet.
    expect(
      allTimeOutcomes({ assignmentsDue: 11, assignmentsSubmitted: 7, assignmentsMissed: 7 } as EngagementSummary),
    ).toEqual({ submitted: 7, missed: 4 });
    expect(
      allTimeOutcomes({ assignmentsDue: 11, assignmentsSubmitted: 0, assignmentsMissed: 7 } as EngagementSummary),
    ).toEqual({ submitted: 0, missed: 7 });
  });
});

describe("trackHealth", () => {
  it("doesn't score attendance before 4 classes", () => {
    // Missed 1 of 3 classes and has no assignments: nothing to score yet.
    const [health] = trackHealth("t1", [allTime("u1", { held: 3, present: 2 })]);
    expect(health.attendance.rate).toBeCloseTo(66.67, 1);
    expect(health.score).toBeNull();
    expect(health.status).toBeNull();
  });

  it("averages attendance and assignments once both count", () => {
    const [health] = trackHealth("t1", [
      allTime("u1", { held: 4, present: 1, due: 2, submitted: 1, missed: 1 }),
    ]);
    // 25% attendance and 50% of assignments.
    expect(health.score).toBe(37.5);
    expect(health.status).toBe("atRisk");
  });

  it("is on track with every class attended and nothing missed", () => {
    const [health] = trackHealth("t1", [allTime("u1", { held: 5, present: 5, due: 3, submitted: 2 })]);
    expect(health.attendance).toEqual({ held: 5, attended: 5, rate: 100 });
    expect(health.assignments.rate).toBe(100);
    expect(health.status).toBe("onTrack");
  });

  it("only says who's inactive when this month is given", () => {
    const quiet = student("u1", [], 2);
    quiet.summary.sessionsPresent = 0;
    expect(trackHealth("t1", [allTime("u1")])[0].inactive).toBeNull();
    expect(trackHealth("t1", [allTime("u1")], [quiet])[0].inactive).toBe(true);
    expect(trackHealth("t1", [allTime("u1")], [student("u1", [], 2)])[0].inactive).toBe(false);
  });
});
