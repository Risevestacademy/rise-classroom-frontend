import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";

import {
  addMonths,
  atRiskStudents,
  cohortTrackTrend,
  dayEngagement,
  engagementQueries,
  engagementQuery,
  engagementRate,
  isFutureMonth,
  monthParam,
  sessionRate,
  submissionRate,
  summarizeCohortTrack,
  type CohortTrackEngagement,
  type EngagementDay,
  type StudentEngagement,
} from "@/lib/engagement";
import { envelope, mockApi } from "@/test/utils";

afterEach(() => vi.unstubAllGlobals());

function day(overrides: Partial<EngagementDay> = {}): EngagementDay {
  return {
    date: "2026-04-07",
    dayOfMonth: 7,
    withinCohort: true,
    classStatus: "NO_CLASS",
    totalSessions: 0,
    presentSessionCount: 0,
    absentSessionCount: 0,
    sessions: [],
    assignments: {
      dueCount: 0,
      submittedCount: 0,
      missedCount: 0,
      reviewedCount: 0,
      activities: [],
    },
    ...overrides,
  };
}

function student(
  id: string,
  counts: { present: number; total: number; submitted?: number; missed?: number },
  days: EngagementDay[] = [],
): StudentEngagement {
  return {
    student: { studentProfileId: `p-${id}`, userId: id, name: id, email: `${id}@x.com` },
    scope: {} as StudentEngagement["scope"],
    summary: {
      sessionsPresent: counts.present,
      sessionsAbsent: counts.total - counts.present,
      totalSessions: counts.total,
      assignmentsSubmitted: counts.submitted ?? 0,
      assignmentsMissed: counts.missed ?? 0,
    } as StudentEngagement["summary"],
    days,
  };
}

describe("months", () => {
  it("formats the API's YYYY-MM and steps across years", () => {
    expect(monthParam({ year: 2026, month: 3 })).toBe("2026-04");
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
    expect(addMonths({ year: 2026, month: 10 }, 3)).toEqual({ year: 2027, month: 1 });
  });

  it("knows a month that hasn't started yet", () => {
    const now = new Date(Date.UTC(2026, 11, 6));
    expect(isFutureMonth({ year: 2026, month: 11 }, now)).toBe(false);
    expect(isFutureMonth({ year: 2027, month: 0 }, now)).toBe(true);
  });
});

function assignments(counts: { submitted?: number; reviewed?: number; missed?: number }) {
  return {
    dueCount: 0,
    submittedCount: counts.submitted ?? 0,
    reviewedCount: counts.reviewed ?? 0,
    missedCount: counts.missed ?? 0,
    activities: [],
  };
}

describe("dayEngagement", () => {
  it("is no activity without classes or settled assignments, or outside the cohort", () => {
    expect(dayEngagement(day())).toBe("none");
    expect(
      dayEngagement(day({ classStatus: "PRESENT", presentSessionCount: 1, withinCohort: false })),
    ).toBe("none");
  });

  it("counts attending class and handing in work as engaged", () => {
    expect(dayEngagement(day({ classStatus: "PRESENT", presentSessionCount: 1 }))).toBe("engaged");
    expect(dayEngagement(day({ assignments: assignments({ submitted: 1 }) }))).toBe("engaged");
    expect(dayEngagement(day({ assignments: assignments({ reviewed: 1 }) }))).toBe("engaged");
  });

  it("counts a skipped class or a missed assignment as missed", () => {
    expect(dayEngagement(day({ classStatus: "ABSENT", absentSessionCount: 1 }))).toBe("missed");
    expect(dayEngagement(day({ assignments: assignments({ missed: 1 }) }))).toBe("missed");
  });

  it("is partly engaged with some of each", () => {
    expect(
      dayEngagement(
        day({
          classStatus: "PRESENT",
          presentSessionCount: 1,
          assignments: assignments({ missed: 1 }),
        }),
      ),
    ).toBe("partial");
    expect(
      dayEngagement(
        day({
          classStatus: "ABSENT",
          absentSessionCount: 1,
          assignments: assignments({ submitted: 1 }),
        }),
      ),
    ).toBe("partial");
  });
});

describe("rates", () => {
  const summary = {
    sessionsPresent: 3,
    totalSessions: 4,
    assignmentsSubmitted: 1,
    assignmentsMissed: 1,
  };

  it("splits engagement into attendance and submission", () => {
    expect(sessionRate(summary)).toBe(75);
    expect(submissionRate(summary)).toBe(50);
  });

  it("combines both into engagement", () => {
    expect(engagementRate(summary)).toBeCloseTo((4 / 6) * 100);
  });

  it("is null with nothing to count", () => {
    const empty = { sessionsPresent: 0, totalSessions: 0, assignmentsSubmitted: 0, assignmentsMissed: 0 };
    expect(sessionRate(empty)).toBeNull();
    expect(submissionRate(empty)).toBeNull();
    expect(engagementRate(empty)).toBeNull();
  });
});

describe("cohort track engagement", () => {
  const engagement: CohortTrackEngagement = {
    scope: {} as CohortTrackEngagement["scope"],
    students: [
      student("a", { present: 2, total: 2, submitted: 2 }, [
        day({ date: "2026-04-02", classStatus: "PRESENT" }),
        day({ date: "2026-04-01", classStatus: "PRESENT" }),
      ]),
      student("b", { present: 1, total: 2, missed: 2 }, [
        day({ date: "2026-04-01", classStatus: "PRESENT" }),
        day({ date: "2026-04-02", classStatus: "ABSENT" }),
        day({ date: "2026-04-03" }),
      ]),
    ],
  };

  it("sums every student's classes and assignments, and counts who missed a class", () => {
    expect(summarizeCohortTrack(engagement)).toEqual({
      rate: 75,
      submissionRate: 50,
      engagementRate: 62.5,
      sessionsPresent: 3,
      totalSessions: 4,
      assignmentsSubmitted: 2,
      assignmentsMissed: 2,
      absentStudents: 1,
      studentCount: 2,
    });
  });

  it("charts the share present on each class day, in date order", () => {
    expect(cohortTrackTrend(engagement)).toEqual([
      { date: "Apr 1", rate: 100 },
      { date: "Apr 2", rate: 50 },
    ]);
  });
});

describe("engagement queries", () => {
  it("reads the student's own month, or another student's in a cohort and track", async () => {
    const api = mockApi({
      "GET /engagement/me": envelope(student("me", { present: 1, total: 1 })),
      "GET /engagement/students/s1": envelope(student("s1", { present: 0, total: 1 })),
    });
    const client = new QueryClient();

    await client.fetchQuery(engagementQuery({ kind: "me" }, "2026-04"));
    await client.fetchQuery(
      engagementQuery(
        { kind: "student", studentId: "s1", cohortId: "c1", trackId: "t1" },
        "2026-04",
      ),
    );

    expect(api.urls("GET /engagement/me")[0].search).toBe("?month=2026-04");
    expect(api.urls("GET /engagement/students/s1")[0].search).toBe(
      "?month=2026-04&cohortId=c1&trackId=t1",
    );
  });

  it("asks for a whole cohort's track", async () => {
    const api = mockApi({
      "GET /engagement": envelope({ scope: {}, students: [] }),
    });

    await new QueryClient().fetchQuery(
      engagementQueries.cohortTrack({ cohortId: "c1", trackId: "t1", month: "2026-04" }),
    );

    expect(api.urls("GET /engagement")[0].search).toBe(
      "?cohortId=c1&trackId=t1&month=2026-04",
    );
  });
});

describe("atRiskStudents", () => {
  it("lists students under 50% engagement, lowest first, once each", () => {
    const list = atRiskStudents([
      student("fine", { present: 3, total: 4 }),
      student("low", { present: 1, total: 4 }),
      student("lowest", { present: 0, total: 2, missed: 1 }),
      student("nothing yet", { present: 0, total: 0 }),
      /* the same student on a second track, doing better there */
      student("low", { present: 2, total: 4, missed: 1 }),
    ]);

    expect(list.map(({ student, rate }) => [student.userId, rate])).toEqual([
      ["lowest", 0],
      ["low", 25],
    ]);
  });
});
