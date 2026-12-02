import { describe, expect, it } from "vitest";

import { isForStudent, type LiveSession } from "@/lib/live-sessions";

const session = (overrides: Partial<LiveSession>): LiveSession => ({
  id: "s1",
  title: "Session",
  description: "",
  type: "TOWNHALL",
  timeZone: "Africa/Lagos",
  seriesId: null,
  status: "upcoming",
  date: "2026-12-02",
  startTime: "10:00",
  endTime: "11:00",
  startsAt: "2026-12-02T09:00:00Z",
  endsAt: "2026-12-02T10:00:00Z",
  endDate: "2026-12-02",
  trackId: null,
  trackName: "",
  hostId: "host",
  hostName: "Host",
  mentorId: null,
  mentorshipId: null,
  cohortId: "c1",
  trackIds: [],
  ...overrides,
});

const student = {
  cohortIds: new Set(["c1"]),
  trackIds: new Set(["frontend"]),
  mentor: { id: "m1", mentorshipId: "ms1" },
};

describe("isForStudent", () => {
  it("includes their cohort's town halls and their tracks' meetings", () => {
    expect(isForStudent(session({}), student)).toBe(true);
    expect(isForStudent(session({ cohortId: "c2" }), student)).toBe(false);
    expect(
      isForStudent(session({ type: "TRACK_MEETING", trackIds: ["design", "frontend"] }), student),
    ).toBe(true);
    expect(
      isForStudent(session({ type: "TRACK_MEETING", trackIds: ["design"] }), student),
    ).toBe(false);
  });

  it("includes sessions with their mentor but not invite-only ones", () => {
    expect(
      isForStudent(session({ type: "MENTORSHIP_PAIR", mentorshipId: "ms1" }), student),
    ).toBe(true);
    expect(
      isForStudent(session({ type: "MENTORSHIP_GROUP", mentorId: "m2" }), student),
    ).toBe(false);
    expect(
      isForStudent(session({ type: "MENTORSHIP_GROUP", mentorId: "m1" }), { ...student, mentor: null }),
    ).toBe(false);
    expect(isForStudent(session({ type: "EXPLICIT_INVITE" }), student)).toBe(false);
  });
});
