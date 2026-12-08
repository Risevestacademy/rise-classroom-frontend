import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  StudentProgress,
  StudentProgressOverview,
} from "@/components/instructor-dashboard/StudentProgress";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

const pastDueAt = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
const futureDueAt = new Date(Date.now() + 24 * 60 * 60_000).toISOString();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock("@/components/instructor-dashboard/InstructorNavbar", () => ({
  InstructorNavbar: () => null,
}));

vi.mock("recharts", () => ({
  Area: () => null,
  AreaChart: ({
    data,
  }: {
    data: { label: string; progress: number }[];
  }) => (
    <output data-testid="progress-chart-data">{JSON.stringify(data)}</output>
  ),
  CartesianGrid: () => null,
  ResponsiveContainer: ({ children }: { children: ReactNode }) => (
    <>{children}</>
  ),
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

function enrollmentDetail(
  enrollmentId: string,
  studentProfileId: string,
  completed: [boolean, boolean],
) {
  return {
    enrollmentId,
    studentProfileId,
    cohortId: "cohort-1",
    trackId: "track-1",
    totalLessons: 2,
    completedLessons: Number(completed[0]) + Number(completed[1]),
    percentage: Number(completed[0]) + Number(completed[1]) === 0 ? 0 : 50,
    curricula: [
      {
        id: "curriculum-1",
        title: "Frontend curriculum",
        totalLessons: 2,
        completedLessons: Number(completed[0]) + Number(completed[1]),
        percentage: 50,
        modules: [
          {
            id: "module-1",
            title: "HTML",
            description: "",
            position: 0,
            totalLessons: 2,
            completedLessons: Number(completed[0]) + Number(completed[1]),
            percentage: 50,
            status: "IN_PROGRESS",
            lessons: [
              {
                id: "lesson-1",
                title: "Page structure",
                position: 0,
                completed: completed[0],
              },
              {
                id: "lesson-2",
                title: "Semantic HTML",
                position: 1,
                completed: completed[1],
              },
            ],
          },
        ],
      },
    ],
  };
}

function curriculumProgressRoutes(
  includeSecondStudent = false,
  noSessions = false,
  lowEngagement = false,
) {
  const rows = [
    {
      userId: "student-1",
      firstName: "Ada",
      lastName: "Obi",
      name: "Ada Obi",
      email: "ada@example.com",
      image: null,
      status: "ACTIVE",
      totalLessons: 2,
      completedLessons: 1,
      percentage: 50,
      enrollments: [
        {
          enrollmentId: "enrollment-1",
          studentProfileId: "profile-1",
          cohort: { id: "cohort-1", name: "Cohort 2026" },
          track: { id: "track-1", name: "Frontend" },
          totalLessons: 2,
          completedLessons: 1,
          percentage: 50,
        },
      ],
    },
    ...(includeSecondStudent
      ? [
          {
            userId: "student-2",
            firstName: "Bola",
            lastName: "Okafor",
            name: "Bola Okafor",
            email: "bola@example.com",
            image: null,
            status: "ACTIVE",
            totalLessons: 2,
            completedLessons: 1,
            percentage: 50,
            enrollments: [
              {
                enrollmentId: "enrollment-2",
                studentProfileId: "profile-2",
                cohort: { id: "cohort-1", name: "Cohort 2026" },
                track: { id: "track-1", name: "Frontend" },
                totalLessons: 2,
                completedLessons: 1,
                percentage: 50,
              },
            ],
          },
        ]
      : []),
  ];
  const api = mockApi({
    "GET /instructor/tracks": envelope([
      {
        id: "assignment-1",
        instructorId: "instructor-1",
        trackId: "track-1",
        cohortId: "cohort-1",
        track: { id: "track-1", name: "Frontend" },
        cohort: {
          id: "cohort-1",
          name: "Cohort 2026",
          startDate: "2026-01-05",
          endDate: "2026-12-19",
        },
      },
    ]),
    "GET /engagement": (_body: unknown, url: URL) => {
      const month = url.searchParams.get("month") ?? "2026-12";
      const totalSessions = noSessions ? 0 : 2;
      return envelope({
        scope: {
          cohortId: "cohort-1",
          cohortName: "Cohort 2026",
          trackId: "track-1",
          trackName: "Frontend",
          month,
          monthStart: `${month}-01`,
          monthEnd: `${month}-31`,
          sessionType: "TRACK_MEETING",
        },
        students: rows.map((row, index) => {
          const sessionsPresent = noSessions
            ? 0
            : index === 0
              ? lowEngagement
                ? 0
                : 1
              : 2;
          return {
            student: {
              studentProfileId: row.enrollments[0].studentProfileId,
              userId: row.userId,
              name: row.name,
              email: row.email,
            },
            scope: {
              cohortId: "cohort-1",
              cohortName: "Cohort 2026",
              cohortStartDate: "2026-01-05",
              cohortEndDate: "2026-12-19",
              trackId: "track-1",
              trackName: "Frontend",
              enrollmentId: row.enrollments[0].enrollmentId,
              month,
              monthStart: `${month}-01`,
              monthEnd: `${month}-31`,
              sessionType: "TRACK_MEETING",
            },
            summary: {
              totalDaysInMonth: 31,
              classDaysCount: totalSessions,
              noClassDaysCount: 31 - totalSessions,
              presentDaysCount: sessionsPresent,
              absentDaysCount: totalSessions - sessionsPresent,
              totalSessions,
              sessionsPresent,
              sessionsAbsent: totalSessions - sessionsPresent,
              attendanceRate: 0,
              assignmentsDue: 0,
              assignmentsSubmitted: 0,
              assignmentsMissed: 0,
              assignmentsReviewed: 0,
              submissionRate: 0,
              qualificationThresholdSeconds: 0,
              presentThresholdPercentage: 0,
            },
            days: [],
          };
        }),
      });
    },
    "GET /instructor/students/curriculum-progress": (
      _body: unknown,
      url: URL,
    ) =>
      envelope({
        page: Number(url.searchParams.get("page")),
        limit: 100,
        total: rows.length,
        totalPages: 1,
        hasNextPage: false,
        items: rows,
      }),
    "GET /instructor/enrollments/enrollment-1/curriculum-progress": envelope({
      ...enrollmentDetail("enrollment-1", "profile-1", [true, false]),
    }),
    "GET /instructor/enrollments/enrollment-2/curriculum-progress": envelope(
      enrollmentDetail("enrollment-2", "profile-2", [false, true]),
    ),
    "GET /instructor/enrollments/enrollment-1/student": envelope({
      enrollment: { enrolledAt: "2026-03-14T09:00:00.000Z" },
    }),
    "GET /instructor/enrollments/enrollment-2/student": envelope({
      enrollment: { enrolledAt: "2026-04-02T09:00:00.000Z" },
    }),
    "GET /instructor/curriculums": envelope([
      {
        id: "curriculum-1",
        trackId: "track-1",
        cohortId: "cohort-1",
        title: "Frontend curriculum",
        status: "ONGOING",
        publishStatus: "PUBLISHED",
        progressMode: "LESSONS",
        totalModules: 1,
        totalLessons: 2,
        totalAssignments: 5,
      },
    ]),
    "GET /instructor/students": envelope([]),
    "GET /auth/get-session": null,
    "GET /instructor/curriculums/curriculum-1/tree": envelope({
      id: "curriculum-1",
      topics: [
        {
          id: "module-assignments",
          curriculumId: "curriculum-1",
          title: "Assignments",
          description: "",
          position: 0,
          publishStatus: "PUBLISHED",
          outcomes: [],
          lessons: [],
          resources: [],
          assignments: [
            {
              id: "assignment-10",
              title: "10 point assignment",
              submissionType: "LINK",
              maxScore: 10,
              publishStatus: "PUBLISHED",
              attachments: [],
            },
            {
              id: "assignment-100",
              title: "100 point assignment",
              submissionType: "LINK",
              maxScore: 100,
              publishStatus: "PUBLISHED",
              attachments: [],
            },
            {
              id: "assignment-ungraded",
              title: "Ungraded assignment",
              submissionType: "LINK",
              maxScore: 10,
              dueAt: pastDueAt,
              publishStatus: "PUBLISHED",
              attachments: [],
            },
            {
              id: "assignment-overdue-missing",
              title: "Overdue missing assignment",
              submissionType: "LINK",
              maxScore: 10,
              dueAt: pastDueAt,
              publishStatus: "PUBLISHED",
              attachments: [],
            },
            {
              id: "assignment-upcoming",
              title: "Upcoming assignment",
              submissionType: "LINK",
              maxScore: 10,
              dueAt: futureDueAt,
              publishStatus: "PUBLISHED",
              attachments: [],
            },
          ],
        },
      ],
    }),
    "GET /instructor/assignments/assignment-10/submissions": envelope({
      items: [
        {
          id: "ada-assignment-10",
          assignmentId: "assignment-10",
          status: "GRADED",
          score: 10,
          isLate: false,
          studentProfile: {
            id: "profile-1",
            user: { id: "student-1", name: "Ada Obi", email: "ada@example.com" },
          },
        },
        ...(includeSecondStudent
          ? [
              {
                id: "bola-assignment-10",
                assignmentId: "assignment-10",
                status: "REVIEWED",
                score: 5,
                isLate: false,
                studentProfile: {
                  id: "profile-2",
                  user: {
                    id: "student-2",
                    name: "Bola Okafor",
                    email: "bola@example.com",
                  },
                },
              },
            ]
          : []),
      ],
      page: 1,
      limit: 100,
      total: includeSecondStudent ? 2 : 1,
      totalPages: 1,
    }),
    "GET /instructor/assignments/assignment-100/submissions": envelope({
      items: [
        {
          id: "ada-assignment-100",
          assignmentId: "assignment-100",
          status: "GRADED",
          score: 0,
          isLate: false,
          studentProfile: {
            id: "profile-1",
            user: { id: "student-1", name: "Ada Obi", email: "ada@example.com" },
          },
        },
        ...(includeSecondStudent
          ? [
              {
                id: "bola-assignment-100",
                assignmentId: "assignment-100",
                status: "GRADED",
                score: 100,
                isLate: false,
                studentProfile: {
                  id: "profile-2",
                  user: {
                    id: "student-2",
                    name: "Bola Okafor",
                    email: "bola@example.com",
                  },
                },
              },
            ]
          : []),
      ],
      page: 1,
      limit: 100,
      total: includeSecondStudent ? 2 : 1,
      totalPages: 1,
    }),
    "GET /instructor/assignments/assignment-ungraded/submissions": envelope({
      items: [
        {
          id: "ada-assignment-ungraded",
          assignmentId: "assignment-ungraded",
          status: "SUBMITTED",
          score: null,
          isLate: false,
          studentProfile: {
            id: "profile-1",
            user: { id: "student-1", name: "Ada Obi", email: "ada@example.com" },
          },
        },
      ],
      page: 1,
      limit: 100,
      total: 1,
      totalPages: 1,
    }),
    "GET /instructor/assignments/assignment-overdue-missing/submissions":
      envelope({
        items: [
          {
            id: "ada-unstarted-assignment",
            assignmentId: "assignment-overdue-missing",
            status: "ASSIGNED",
            score: null,
            isLate: false,
            studentProfile: {
              id: "profile-1",
              user: {
                id: "student-1",
                name: "Ada Obi",
                email: "ada@example.com",
              },
            },
          },
          ...(includeSecondStudent
            ? [
                {
                  id: "bola-missed-assignment",
                  assignmentId: "assignment-overdue-missing",
                  status: "MISSED",
                  score: null,
                  isLate: false,
                  studentProfile: {
                    id: "profile-2",
                    user: {
                      id: "student-2",
                      name: "Bola Okafor",
                      email: "bola@example.com",
                    },
                  },
                },
              ]
            : []),
        ],
        page: 1,
        limit: 100,
        total: includeSecondStudent ? 2 : 1,
        totalPages: 1,
      }),
    "GET /instructor/assignments/assignment-upcoming/submissions": envelope({
      items: [],
      page: 1,
      limit: 100,
      total: 0,
      totalPages: 0,
    }),
  });

  return api;
}

describe("StudentProgress", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/instructor/student-progress");
  });

  it("shows unavailable states instead of sample data when overview data is absent", () => {
    render(
      <StudentProgressOverview
        modules={[
          {
            id: "module-1",
            name: "Module without lessons",
            percentage: null,
            completedLessons: 0,
            totalLessons: 0,
          },
        ]}
      />,
    );

    expect(screen.getByRole("heading", { name: "Track unavailable" })).toBeInTheDocument();
    expect(screen.getByText("Track summary unavailable")).toBeInTheDocument();
    expect(screen.getByText("Lesson progress unavailable.")).toBeInTheDocument();
    expect(screen.getByText("Module without lessons")).toBeInTheDocument();
    expect(screen.getAllByText("--").length).toBeGreaterThan(0);
    expect(
      screen.getByRole("progressbar", { name: "Module without lessons progress" }),
    ).not.toHaveAttribute("aria-valuenow");
    expect(screen.getByText("Engagement data unavailable.")).toBeInTheDocument();
    expect(screen.queryByText("68%")).not.toBeInTheDocument();
    expect(screen.queryByText("74%")).not.toBeInTheDocument();
    expect(screen.queryByText("82%")).not.toBeInTheDocument();
    expect(screen.queryByText("Tunde Adeyemi")).not.toBeInTheDocument();
  });

  it("uses the assigned scope and renders live enrollment lessons", async () => {
    window.history.replaceState(
      {},
      "",
      "/instructor/student-progress/lessons?student=student-1",
    );
    const api = curriculumProgressRoutes();

    renderWithClient(<StudentProgress view="lessons" />);

    expect(await screen.findByText("Page structure")).toBeInTheDocument();
    expect(screen.getByText("Semantic HTML")).toBeInTheDocument();
    expect(
      screen.getByText("Completed", { selector: 'span[data-slot="badge"]' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Incomplete", { selector: 'span[data-slot="badge"]' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ada Obi.*Frontend/)).toBeInTheDocument();
    expect(screen.queryByText(/Due /)).not.toBeInTheDocument();

    const listRequest = api.urls(
      "GET /instructor/students/curriculum-progress",
    )[0];
    expect(listRequest.searchParams.get("cohortId")).toBe("cohort-1");
    expect(listRequest.searchParams.get("trackId")).toBe("track-1");
    expect(
      api.urls(
        "GET /instructor/enrollments/enrollment-1/curriculum-progress",
      ),
    ).toHaveLength(1);
  });

  it("calculates class completion rates by lesson", async () => {
    const api = curriculumProgressRoutes(true);
    renderWithClient(<StudentProgress />);

    expect(await screen.findByTestId("progress-chart-data")).toHaveTextContent(
      JSON.stringify([
        { label: "Page structure", progress: 50 },
        { label: "Semantic HTML", progress: 50 },
      ]),
    );
    const averageGrade = screen.getByText("Average grade").parentElement;
    expect(averageGrade?.querySelector("p")?.textContent).toBe("36%");
    const attendance = screen.getByText("Attendance").parentElement;
    expect(attendance?.querySelector("p")?.textContent).toBe("75%");
    const atRisk = screen.getByText("Students at risk").parentElement;
    expect(atRisk?.querySelector("p")?.textContent).toBe("0");
    expect(
      screen.getByText("Engagement below 50% this month"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No students are below 50% engagement this month."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("3/4 student-sessions this month"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Jan 5, 2026 – Dec 19, 2026/),
    ).toBeInTheDocument();
    const engagementRequest = api.urls("GET /engagement")[0];
    expect(engagementRequest.searchParams.get("cohortId")).toBe("cohort-1");
    expect(engagementRequest.searchParams.get("trackId")).toBe("track-1");
    expect(engagementRequest.searchParams.get("month")).toMatch(/^\d{4}-\d{2}$/);
    expect(
      api.urls(
        "GET /instructor/enrollments/enrollment-1/curriculum-progress",
      ),
    ).toHaveLength(1);
    expect(
      api.urls(
        "GET /instructor/enrollments/enrollment-2/curriculum-progress",
      ),
    ).toHaveLength(1);
  });

  it("counts overdue unstarted work as zero but excludes pending and upcoming work", async () => {
    window.history.replaceState(
      {},
      "",
      "/instructor/student-progress?student=student-1",
    );
    const api = curriculumProgressRoutes();
    renderWithClient(<StudentProgress />);

    expect(
      await screen.findByRole("heading", { name: "Ada Obi" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Individual student · Frontend · Joined Mar 14, 2026",
      ),
    ).toBeInTheDocument();
    const courseGrade = screen.getByText("Course grade").parentElement;
    expect(courseGrade?.querySelector("p")?.textContent).toBe("33%");
    const attendance = screen.getByText("Attendance").parentElement;
    expect(attendance?.querySelector("p")?.textContent).toBe("50%");
    expect(screen.getByText("1/2 sessions this month")).toBeInTheDocument();
    const overdueLessons = screen.getByText("Overdue lessons").parentElement;
    expect(overdueLessons?.querySelector("p")?.textContent).toBe("--");
    expect(
      screen.getByText("Lesson deadlines unavailable"),
    ).toBeInTheDocument();
    expect(
      api.urls("GET /instructor/assignments/assignment-ungraded/submissions"),
    ).toHaveLength(1);
    expect(
      api.urls(
        "GET /instructor/assignments/assignment-overdue-missing/submissions",
      ),
    ).toHaveLength(1);
    expect(
      api.urls("GET /instructor/assignments/assignment-upcoming/submissions"),
    ).toHaveLength(1);
  });

  it("shows no attendance percentage when no sessions were held this month", async () => {
    window.history.replaceState(
      {},
      "",
      "/instructor/student-progress?student=student-1",
    );
    curriculumProgressRoutes(false, true);
    renderWithClient(<StudentProgress />);

    expect(
      await screen.findByRole("heading", { name: "Ada Obi" }),
    ).toBeInTheDocument();
    const attendance = screen.getByText("Attendance").parentElement;
    expect(attendance?.querySelector("p")?.textContent).toBe("--");
    expect(screen.getByText("No sessions this month")).toBeInTheDocument();
  });

  it("uses monthly engagement to populate the needs-attention list", async () => {
    const api = curriculumProgressRoutes(true, false, true);
    renderWithClient(<StudentProgress view="attention" />);

    expect(
      await screen.findByText(
        "1 students below 50% engagement this month across Frontend",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Ada Obi")).toBeInTheDocument();
    expect(screen.queryByText("Bola Okafor")).not.toBeInTheDocument();
    expect(screen.getByText("0% engagement this month")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(api.urls("GET /engagement")[0].searchParams.get("cohortId")).toBe(
      "cohort-1",
    );
    expect(
      api.urls("GET /engagement")[0].searchParams.get("trackId"),
    ).toBe("track-1");
  });
});
