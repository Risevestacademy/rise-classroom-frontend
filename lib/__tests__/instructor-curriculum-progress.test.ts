import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import {
  instructorQueries,
  type InstructorStudentCurriculumProgress,
} from "@/lib/instructor";
import { envelope, mockApi } from "@/test/utils";

function student(userId: string): InstructorStudentCurriculumProgress {
  return {
    userId,
    firstName: "Ada",
    lastName: "Obi",
    name: "Ada Obi",
    email: "ada@example.com",
    image: null,
    status: "ACTIVE",
    totalLessons: 10,
    completedLessons: 3,
    percentage: 30,
    enrollments: [
      {
        enrollmentId: `enrollment-${userId}`,
        studentProfileId: `profile-${userId}`,
        cohort: { id: "cohort-1", name: "Cohort 2026" },
        track: { id: "track-1", name: "Frontend" },
        totalLessons: 10,
        completedLessons: 3,
        percentage: 30,
      },
    ],
  };
}

describe("instructor curriculum progress queries", () => {
  it("loads every page of the assigned cohort and track", async () => {
    const api = mockApi({
      "GET /instructor/students/curriculum-progress": (
        _body: unknown,
        url: URL,
      ) => {
        const page = Number(url.searchParams.get("page"));
        return envelope({
          page,
          limit: 100,
          total: 2,
          totalPages: 2,
          hasNextPage: page === 1,
          items: [student(`student-${page}`)],
        });
      },
    });

    const queryClient = new QueryClient();
    const result = await queryClient.fetchQuery(
      instructorQueries.curriculumProgress({
        cohortId: "cohort-1",
        trackId: "track-1",
      }),
    );

    expect(result.map(({ userId }) => userId)).toEqual([
      "student-1",
      "student-2",
    ]);
    expect(api.urls("GET /instructor/students/curriculum-progress")).toHaveLength(
      2,
    );
    expect(
      api
        .urls("GET /instructor/students/curriculum-progress")
        .map((url) => [
          url.searchParams.get("cohortId"),
          url.searchParams.get("trackId"),
          url.searchParams.get("limit"),
        ]),
    ).toEqual([
      ["cohort-1", "track-1", "100"],
      ["cohort-1", "track-1", "100"],
    ]);

    queryClient.clear();
  });

  it("loads module and lesson progress by enrollment ID", async () => {
    const detail = {
      enrollmentId: "enrollment-1",
      studentProfileId: "profile-1",
      cohortId: "cohort-1",
      trackId: "track-1",
      totalLessons: 1,
      completedLessons: 1,
      percentage: 100,
      curricula: [],
    };
    const api = mockApi({
      "GET /instructor/enrollments/enrollment-1/curriculum-progress":
        envelope(detail),
    });
    const queryClient = new QueryClient();

    await expect(
      queryClient.fetchQuery(
        instructorQueries.enrollmentCurriculumProgress("enrollment-1"),
      ),
    ).resolves.toEqual(detail);
    expect(
      api.urls("GET /instructor/enrollments/enrollment-1/curriculum-progress"),
    ).toHaveLength(1);

    queryClient.clear();
  });
});
