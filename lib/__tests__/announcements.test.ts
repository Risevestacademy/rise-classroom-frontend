import { describe, expect, it } from "vitest";

import {
  audienceLabel,
  inDateRange,
  matchesAudience,
  type AudienceNames,
} from "@/lib/announcements";

const names: AudienceNames = {
  cohorts: new Map([["c1", "Cohort 2026"]]),
  tracks: new Map([["t1", "Design"]]),
};

describe("audienceLabel", () => {
  it("names the cohort, and the track when there is one", () => {
    expect(audienceLabel({ cohortId: "c1", trackId: null }, names)).toBe("Cohort 2026");
    expect(audienceLabel({ cohortId: "c1", trackId: "t1" }, names)).toBe(
      "Design track · Cohort 2026",
    );
  });
});

describe("matchesAudience", () => {
  const cohort = { cohortId: "c1", trackId: null };
  const track = { cohortId: "c1", trackId: "t1" };

  it("matches by cohort or by track", () => {
    expect(matchesAudience(cohort, "all")).toBe(true);
    expect(matchesAudience(cohort, "cohort:c1")).toBe(true);
    expect(matchesAudience(track, "cohort:c1")).toBe(true);
    expect(matchesAudience(cohort, "cohort:c2")).toBe(false);
    expect(matchesAudience(track, "track:t1")).toBe(true);
    expect(matchesAudience(cohort, "track:t1")).toBe(false);
  });
});

describe("inDateRange", () => {
  const now = new Date("2026-11-17T12:00:00Z").getTime();

  it("keeps announcements inside the range", () => {
    expect(inDateRange("2026-11-12T12:00:00Z", "7d", now)).toBe(true);
    expect(inDateRange("2026-11-01T12:00:00Z", "7d", now)).toBe(false);
    expect(inDateRange("2020-01-01T00:00:00Z", "all", now)).toBe(true);
  });
});
