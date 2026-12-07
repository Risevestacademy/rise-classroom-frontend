import { describe, expect, it } from "vitest";

import { toMentor } from "@/lib/mentors";
import { makeUser } from "@/test/fixtures";

describe("toMentor", () => {
  it("shows how many students the mentor has", () => {
    expect(toMentor(makeUser({ role: "MENTOR", assignedStudents: 4 })).studentsAssigned).toBe(4);
    expect(toMentor(makeUser({ role: "MENTOR", assignedStudents: 0 })).studentsAssigned).toBe(0);
  });

  it("leaves the count empty when the API doesn't send one", () => {
    expect(toMentor(makeUser({ role: "MENTOR" })).studentsAssigned).toBeNull();
  });
});
