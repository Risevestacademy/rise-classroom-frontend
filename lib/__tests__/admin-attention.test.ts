import { describe, expect, it } from "vitest";

import { attentionItems, type AttentionSnapshot } from "@/lib/admin-attention";

const tracks = [
  { id: "t1", name: "Frontend" },
  { id: "t2", name: "Design" },
];
const all = () => new Set(["t1", "t2"]);

function snapshot(overrides: Partial<AttentionSnapshot> = {}): AttentionSnapshot {
  return {
    cohort: { id: "c1", name: "Cohort 2026", status: "active", daysLeft: 60 },
    instructorTrackIds: all(),
    mentorTrackIds: all(),
    publishedCurriculumTrackIds: all(),
    invited: { students: 0, instructors: 0, mentors: 0 },
    staffByTrack: new Map(),
    ...overrides,
  };
}

const ids = (items: { id: string }[]) => items.map((item) => item.id);

describe("attentionItems", () => {
  it("is empty when every track is staffed and published", () => {
    expect(attentionItems(snapshot(), tracks)).toEqual([]);
  });

  it("flags tracks with no instructor, published curriculum or mentor, most urgent first", () => {
    const items = attentionItems(
      snapshot({
        instructorTrackIds: new Set(["t1"]),
        publishedCurriculumTrackIds: new Set(["t1"]),
        mentorTrackIds: new Set(),
      }),
      tracks,
    );
    expect(ids(items)).toEqual(["no-instructor", "no-curriculum", "no-mentor"]);
    expect(items[0].title).toBe("Design has no instructor");
    expect(items[0].subtitle).toBe("In Cohort 2026");
    expect(items[2].title).toBe("2 tracks have no mentor");
    expect(items[2].subtitle).toBe("Frontend and Design");
  });

  it("counts invites nobody has accepted", () => {
    const items = attentionItems(
      snapshot({ invited: { students: 2, instructors: 0, mentors: 1 } }),
      tracks,
    );
    expect(items.map((item) => item.title)).toEqual([
      "2 students yet to accept their invite",
      "1 mentor yet to accept their invite",
    ]);
    expect(items[0].href).toBe("/admin/students?onboardingStatus=INVITED");
  });

  it("warns when an active cohort is about to end", () => {
    const ending = { id: "c1", name: "Cohort 2026", daysLeft: 5 };
    const [item] = attentionItems(snapshot({ cohort: { ...ending, status: "active" } }), tracks);
    expect(item.title).toBe("Cohort 2026 ends in 5 days");
    expect(
      attentionItems(snapshot({ cohort: { ...ending, status: "completed" } }), tracks),
    ).toEqual([]);
  });
});
