import { describe, expect, it } from "vitest";

import type { CurriculumModule } from "@/features/curriculum/types";
import type { AdminUser } from "@/lib/admin";
import type { LiveSession } from "@/lib/live-sessions";
import type { MyMentee } from "@/lib/mentors";
import {
  menteeResults,
  searchScopeOf,
  curriculumResults,
  highlightParts,
  personResults,
  scoreMatch,
  searchHref,
  sessionResults,
} from "@/lib/search";

describe("scoreMatch", () => {
  it("ranks a whole title over its start, a word start, then inside a word", () => {
    expect(scoreMatch("design", "Design")).toBe(100);
    expect(scoreMatch("design", "Design basics")).toBe(80);
    expect(scoreMatch("basics", "Design basics")).toBe(60);
    expect(scoreMatch("sign", "Design basics")).toBe(40);
  });

  it("needs every word, from the title or the extra fields", () => {
    expect(scoreMatch("design ada", "Design basics")).toBe(0);
    expect(scoreMatch("design ada", "Design basics", ["Ada Obi"])).toBe(20);
  });

  it("ignores case and accents", () => {
    expect(scoreMatch("ADE", "Adé Bello")).toBeGreaterThan(0);
  });

  it("matches nothing for an empty query", () => {
    expect(scoreMatch("  ", "Design")).toBe(0);
  });
});

describe("highlightParts", () => {
  it("marks each match of every word", () => {
    expect(highlightParts("Design basics", "des bas")).toEqual([
      { text: "Des", match: true },
      { text: "ign ", match: false },
      { text: "bas", match: true },
      { text: "ics", match: false },
    ]);
  });
});

const user = (overrides: Partial<AdminUser>): AdminUser => ({
  id: "u1",
  name: "Ada Obi",
  firstName: "Ada",
  lastName: "Obi",
  email: "ada@example.com",
  role: "STUDENT",
  status: "ACTIVE",
  onboardingStatus: "COMPLETED",
  createdAt: "2026-10-01T00:00:00.000Z",
  ...overrides,
});

describe("personResults", () => {
  it("links each role to its profile and leaves out admins", () => {
    const results = personResults(
      [
        user({ id: "s1" }),
        user({ id: "m1", role: "MENTOR", description: "Engineer @ Meta" }),
        user({ id: "a1", role: "SUPERADMIN" }),
      ],
      "ada",
    );

    expect(results.map((result) => result.href).sort()).toEqual([
      "/admin/mentors/m1",
      "/admin/students/s1",
    ]);
    expect(results.find((result) => result.kind === "mentor")?.subtitle).toBe(
      "Mentor · Engineer @ Meta",
    );
  });

  it("flags suspended and invited people", () => {
    const [suspended, invited] = personResults(
      [
        user({ id: "s1", name: "Ada A", status: "SUSPENDED" }),
        user({ id: "s2", name: "Ada B", onboardingStatus: "INVITED" }),
      ],
      "ada",
    );
    expect(suspended.status).toBe("Suspended");
    expect(invited.status).toBe("Invited");
  });
});

describe("curriculumResults", () => {
  const modules = [
    {
      id: "t1",
      curriculumId: "c1",
      title: "Layouts",
      status: "PUBLISHED",
      resources: [{ id: "r1", name: "grid.pdf", title: "Grid guide", status: "PUBLISHED" }],
      lessons: [
        {
          id: "l1",
          title: "Grid systems",
          resources: [{ id: "r2", name: "grids.png", title: "", status: "DRAFT" }],
        },
      ],
      assignments: [{ id: "a1", title: "Build a grid", status: "DRAFT" }],
    },
  ] as unknown as CurriculumModule[];

  it("finds modules, lessons, assignments and resources, linked to where they open", () => {
    const results = curriculumResults(
      {
        id: "c1",
        trackId: "tr1",
        title: "Product design",
        status: "ONGOING",
        publishStatus: "PUBLISHED",
        progressMode: "SEQUENTIAL",
        totalModules: 1,
        totalLessons: 1,
        totalAssignments: 1,
      },
      modules,
      "Design",
      "grid",
    ).filter((result) => result.score > 0);

    expect(
      results.map((result) => [result.kind, result.title, result.href, result.status]),
    ).toEqual([
      ["lesson", "Grid systems", "/admin/curriculum/c1/modules/t1", undefined],
      ["assignment", "Build a grid", "/admin/curriculum/c1?tab=assignments&assignment=a1", "Draft"],
      ["resource", "Grid guide", "/admin/curriculum/c1?tab=resources&resource=r1", undefined],
      ["resource", "grids.png", "/admin/curriculum/c1?tab=resources&resource=r2", "Draft"],
    ]);
    expect(results[1].subtitle).toBe("Module 1 · Product design");
  });
});

describe("sessionResults", () => {
  const session = (overrides: Partial<LiveSession>): LiveSession =>
    ({
      id: "s1",
      title: "Weekly retro",
      seriesId: null,
      status: "upcoming",
      date: "2026-12-04",
      startTime: "09:00",
      startsAt: "2026-12-04T08:00:00.000Z",
      endsAt: "2026-12-04T09:00:00.000Z",
      trackName: "",
      hostName: "Ada Obi",
      ...overrides,
    }) as LiveSession;

  it("shows a series once, at its next occurrence", () => {
    const now = Date.parse("2026-12-05T00:00:00.000Z");
    const results = sessionResults(
      [
        session({ id: "a", seriesId: "x", date: "2026-12-04", startsAt: "2026-12-04T08:00:00.000Z", endsAt: "2026-12-04T09:00:00.000Z", status: "completed" }),
        session({ id: "b", seriesId: "x", date: "2026-12-11", startsAt: "2026-12-11T08:00:00.000Z", endsAt: "2026-12-11T09:00:00.000Z" }),
        session({ id: "c", seriesId: "x", date: "2026-12-18", startsAt: "2026-12-18T08:00:00.000Z", endsAt: "2026-12-18T09:00:00.000Z" }),
      ],
      "retro",
      now,
    );

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      id: "b",
      href: "/admin/live-sessions?session=b",
      subtitle: "Fri, 11 Dec 2026 · 09:00 · Ada Obi · 2 more in series",
    });
  });

  it("finds sessions by host too", () => {
    expect(sessionResults([session({})], "ada", 0)).toHaveLength(1);
  });
});

describe("searchHref", () => {
  it("builds the search page link", () => {
    expect(searchHref(" ada obi ", "people")).toBe("/admin/search?q=ada+obi&tab=people");
  });
});

describe("menteeResults", () => {
  const mentee = (id: string, name: string, cohort: string): MyMentee => ({
    id: `mentorship-${id}`,
    assignedAt: "2026-11-01T00:00:00.000Z",
    student: {
      id: `profile-${id}`,
      cohort: { id: cohort, name: cohort },
      user: { id, name, email: `${id}@example.com` },
    },
  });
  const mentees = [mentee("s1", "Halima Obi", "Cohort 4"), mentee("s2", "Tunde Bello", "Cohort 5")];

  it("finds a mentor's students by name and links to their profile", () => {
    expect(menteeResults(mentees, "halima")).toEqual([
      expect.objectContaining({
        id: "s1",
        title: "Halima Obi",
        subtitle: "Student · Cohort 4 · s1@example.com",
        href: "/mentor/students/s1",
      }),
    ]);
  });

  it("finds students by cohort", () => {
    expect(menteeResults(mentees, "cohort 5").map((result) => result.id)).toEqual(["s2"]);
  });
});

describe("searchScopeOf", () => {
  it("gives the mentor area its own search", () => {
    expect(searchScopeOf("/mentor")).toBe("mentor");
    expect(searchScopeOf("/platform-admin")).toBe("platform-admin");
  });

  it("is null for an area without search", () => {
    expect(searchScopeOf("/somewhere")).toBeNull();
  });
});
