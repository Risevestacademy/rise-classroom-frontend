import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";

import { HealthCard } from "@/components/student-profile/HealthCard";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

function engagement(summary: Record<string, number>) {
  return envelope({
    student: { studentProfileId: "p1", userId: "u1", name: "Ugochi", email: "u@x.com" },
    scope: { trackId: "t1", trackName: "Frontend", month: "all" },
    summary,
    days: [],
  });
}

describe("student health card", () => {
  it("asks for the whole cohort and shows the score behind the status", async () => {
    const api = mockApi({
      "GET /engagement/students/u1": engagement({
        totalSessions: 3,
        sessionsPresent: 3,
        assignmentsDue: 11,
        assignmentsSubmitted: 7,
        assignmentsMissed: 7,
      }),
    });
    renderWithClient(<HealthCard studentId="u1" />);

    // Attendance isn't scored before 4 classes, so the score is assignments only: 7 of 11.
    expect(await screen.findByText("64")).toBeInTheDocument();
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
    expect(screen.getByText(/3 of 3 classes attended/)).toBeInTheDocument();
    expect(screen.getByText(/once 4 classes have been held/)).toBeInTheDocument();
    expect(screen.getByText(/7 handed in, 4 missed/)).toBeInTheDocument();
    expect(api.urls("GET /engagement/students/u1")[0].searchParams.get("month")).toBe("all");
  });

  it("calls a student with high attendance and nothing missed on track", async () => {
    mockApi({
      "GET /engagement/students/u1": engagement({
        totalSessions: 5,
        sessionsPresent: 5,
        assignmentsDue: 2,
        assignmentsSubmitted: 2,
        assignmentsMissed: 0,
      }),
    });
    renderWithClient(<HealthCard studentId="u1" />);

    expect(await screen.findByText("On track")).toBeInTheDocument();
    expect(screen.getByText("100")).toBeInTheDocument();
  });

  it("says when there's nothing to score yet", async () => {
    mockApi({ "GET /engagement/students/u1": engagement({ totalSessions: 0, sessionsPresent: 0 }) });
    renderWithClient(<HealthCard studentId="u1" />);

    expect(await screen.findByText("Not enough data")).toBeInTheDocument();
  });
});
