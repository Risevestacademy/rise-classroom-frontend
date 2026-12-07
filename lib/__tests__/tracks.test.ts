import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";

import { averageProgress, trackQueries } from "@/lib/tracks";
import { envelope, mockApi } from "@/test/utils";

afterEach(() => vi.unstubAllGlobals());

const row = (userId: string, cohortId: string, done: number, total: number) => ({
  userId,
  name: userId,
  email: `${userId}@example.com`,
  image: null,
  totalLessons: total,
  completedLessons: done,
  percentage: total === 0 ? null : Math.round((done / total) * 100),
  enrollments: [
    {
      enrollmentId: `e-${userId}`,
      studentProfileId: `sp-${userId}`,
      cohort: { id: cohortId, name: "Cohort" },
      track: { id: "t1", name: "Track" },
      totalLessons: total,
      completedLessons: done,
      percentage: total === 0 ? null : Math.round((done / total) * 100),
    },
  ],
});

describe("averageProgress", () => {
  it("weighs every student the same, and is 0 with nobody on the track", () => {
    const summary = (percentage: number) => ({
      userId: String(percentage),
      completedLessons: 0,
      totalLessons: 10,
      percentage,
    });
    expect(averageProgress([summary(100), summary(50), summary(0)])).toBe(50);
    expect(averageProgress([])).toBe(0);
  });
});

describe("trackQueries.progress", () => {
  it("reads the track's students in one request, counting only this cohort", async () => {
    const api = mockApi({
      "GET /admin/students/curriculum-progress": envelope({
        items: [row("u1", "c1", 4, 10), row("u2", "other", 9, 10), row("u3", "c1", 0, 0)],
        page: 1,
        limit: 100,
        total: 3,
        totalPages: 1,
      }),
    });

    const rows = await new QueryClient().fetchQuery(trackQueries.progress("t1", "c1"));

    expect(rows.map((item) => item.percentage)).toEqual([40, 0, 0]);
    expect(rows[0]).toMatchObject({ userId: "u1", completedLessons: 4, totalLessons: 10 });
    const url = api.urls("GET /admin/students/curriculum-progress")[0];
    expect(url.searchParams.get("cohortId")).toBe("c1");
    expect(url.searchParams.get("trackId")).toBe("t1");
  });
});

describe("trackQueries.curriculum", () => {
  it("picks the curriculum for the cohort, or null when there isn't one", async () => {
    mockApi({
      "GET /admin/tracks/t1/curriculums": envelope([
        { id: "a", cohortId: "other", totalLessons: 5 },
        { id: "b", cohortId: "c1", totalLessons: 12 },
      ]),
    });
    const client = new QueryClient();

    expect(await client.fetchQuery(trackQueries.curriculum("t1", "c1"))).toMatchObject({
      id: "b",
      totalLessons: 12,
    });
    expect(await client.fetchQuery(trackQueries.curriculum("t1", "none"))).toBeNull();
  });
});
