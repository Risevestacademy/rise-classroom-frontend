import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";

import {
  AssignStudentsDialog,
  ReassignStudentDialog,
} from "@/components/MentorAssignmentDialogs";
import { makeUser } from "@/test/fixtures";
import { envelope, mockApi, renderWithClient, reply } from "@/test/utils";

const mentor = makeUser({
  id: "mentor-1",
  name: "David Orobosa",
  email: "david@example.com",
  role: "MENTOR",
  instructorTrack: [
    { cohort: { id: "cohort-1", name: "Cohort 2026" }, track: { id: "track-1", name: "Design" } },
  ],
});

const students = [
  makeUser({ id: "student-1", name: "Tobi Adeyemi", email: "tobi@example.com" }),
  makeUser({ id: "student-2", name: "Grace Williams", email: "grace@example.com" }),
];

function studentsPage() {
  return envelope({ items: students, page: 1, limit: 100, total: 2, totalPages: 1 });
}

const noMentees = { "GET /admin/users/mentor-1/mentees": envelope([]) };

describe("AssignStudentsDialog", () => {
  it("lists students from the mentor's cohort and track", async () => {
    const api = mockApi({ ...noMentees, "GET /admin/users": studentsPage() });
    renderWithClient(
      <AssignStudentsDialog mentor={mentor} open onOpenChange={() => {}} />,
    );

    expect(await screen.findByText("Tobi Adeyemi")).toBeInTheDocument();
    const [url] = api.urls("GET /admin/users");
    expect(url.searchParams.get("role")).toBe("STUDENT");
    expect(url.searchParams.get("cohortId")).toBe("cohort-1");
    expect(url.searchParams.get("trackId")).toBe("track-1");
  });

  it("reads the cohort and track from a mentor's mentorTrack", async () => {
    const api = mockApi({
      "GET /admin/users/mentor-2/mentees": envelope([]),
      "GET /admin/users": studentsPage(),
    });
    const mentorOnMentorTrack = makeUser({
      id: "mentor-2",
      role: "MENTOR",
      mentorTrack: [
        { cohort: { id: "cohort-2", name: "Cohort 2027" }, track: { id: "track-2", name: "Backend" } },
      ],
    });
    renderWithClient(
      <AssignStudentsDialog
        mentor={mentorOnMentorTrack}
        open
        onOpenChange={() => {}}
      />,
    );

    expect(await screen.findByText("Tobi Adeyemi")).toBeInTheDocument();
    const [url] = api.urls("GET /admin/users");
    expect(url.searchParams.get("cohortId")).toBe("cohort-2");
    expect(url.searchParams.get("trackId")).toBe("track-2");
  });

  it("searches through the API", async () => {
    const api = mockApi({ ...noMentees, "GET /admin/users": studentsPage() });
    const { user } = renderWithClient(
      <AssignStudentsDialog mentor={mentor} open onOpenChange={() => {}} />,
    );

    await screen.findByText("Tobi Adeyemi");
    await user.type(screen.getByPlaceholderText(/Search students/), "grace@");
    await vi.waitFor(() =>
      expect(api.urls("GET /admin/users").at(-1)?.searchParams.get("search")).toBe(
        "grace@",
      ),
    );
  });

  it("leaves out current mentees and stops at the mentor's free places", async () => {
    const mentee = (id: string) => ({ mentorshipId: id, user: { id } });
    mockApi({
      "GET /admin/users/mentor-1/mentees": envelope([
        mentee("student-1"),
        mentee("m-2"),
        mentee("m-3"),
      ]),
      "GET /admin/users": studentsPage(),
    });
    const { user } = renderWithClient(
      <AssignStudentsDialog mentor={mentor} open onOpenChange={() => {}} />,
    );

    expect(await screen.findByText("Grace Williams")).toBeInTheDocument();
    expect(screen.queryByText("Tobi Adeyemi")).not.toBeInTheDocument();
    expect(screen.getByText(/1 of 4 places left/)).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /Grace Williams/ }));
    expect(screen.getByRole("checkbox", { name: /Grace Williams/ })).toBeChecked();
  });

  it("leaves out students another mentor on the cohort and track has", async () => {
    const otherMentor = makeUser({
      id: "mentor-3",
      role: "MENTOR",
      mentorTrack: [
        { cohort: { id: "cohort-1", name: "Cohort 2026" }, track: { id: "track-1", name: "Design" } },
      ],
    });
    mockApi({
      ...noMentees,
      "GET /admin/users/mentor-3/mentees": envelope([
        { mentorshipId: "ms-9", user: { id: "student-1" } },
      ]),
      "GET /admin/users": (_body: unknown, url: URL) =>
        url.searchParams.get("role") === "MENTOR"
          ? envelope({ items: [mentor, otherMentor], page: 1, limit: 20, total: 2, totalPages: 1 })
          : studentsPage(),
    });
    renderWithClient(
      <AssignStudentsDialog mentor={mentor} open onOpenChange={() => {}} />,
    );

    expect(await screen.findByText("Grace Williams")).toBeInTheDocument();
    expect(screen.queryByText("Tobi Adeyemi")).not.toBeInTheDocument();
    expect(screen.getByText(/4 of 4 places left/)).toBeInTheDocument();
  });

  it("says when the mentor is already full", async () => {
    const mentee = (id: string) => ({ mentorshipId: id, user: { id } });
    mockApi({
      "GET /admin/users/mentor-1/mentees": envelope(
        ["m-1", "m-2", "m-3", "m-4"].map(mentee),
      ),
      "GET /admin/users": studentsPage(),
    });
    renderWithClient(
      <AssignStudentsDialog mentor={mentor} open onOpenChange={() => {}} />,
    );

    expect(
      await screen.findByText(/already has 4 students/),
    ).toBeInTheDocument();
  });

  it("assigns every selected student, then closes", async () => {
    const onOpenChange = vi.fn();
    const api = mockApi({
      ...noMentees,
      "GET /admin/users": studentsPage(),
      "POST /mentors/assign": envelope({ id: "m-1" }),
    });
    const { user } = renderWithClient(
      <AssignStudentsDialog mentor={mentor} open onOpenChange={onOpenChange} />,
    );

    const assign = screen.getByRole("button", { name: "Assign student" });
    expect(assign).toBeDisabled();

    await user.click(await screen.findByRole("checkbox", { name: /Tobi Adeyemi/ }));
    await user.click(screen.getByRole("checkbox", { name: /Grace Williams/ }));
    expect(screen.getByText("2 students selected")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Assign students" }));

    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api.bodies("POST /mentors/assign")).toEqual([
      { mentorId: "mentor-1", studentUserId: "student-1" },
      { mentorId: "mentor-1", studentUserId: "student-2" },
    ]);
  });

  it("shows the API's reason when the mentor is full", async () => {
    const onOpenChange = vi.fn();
    mockApi({
      ...noMentees,
      "GET /admin/users": studentsPage(),
      "POST /mentors/assign": reply(400, { message: "Mentor has reached the maximum of 4 mentees" }),
    });
    const { user } = renderWithClient(
      <AssignStudentsDialog mentor={mentor} open onOpenChange={onOpenChange} />,
    );

    await user.click(await screen.findByRole("checkbox", { name: /Tobi Adeyemi/ }));
    await user.click(screen.getByRole("button", { name: "Assign student" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mentor has reached the maximum of 4 mentees",
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("explains when the mentor has no cohort and track", () => {
    mockApi({});
    renderWithClient(
      <AssignStudentsDialog
        mentor={{ ...mentor, instructorTrack: [] }}
        open
        onOpenChange={() => {}}
      />,
    );

    expect(screen.getByText(/isn't on a cohort and track yet/)).toBeInTheDocument();
  });
});

describe("ReassignStudentDialog", () => {
  const onTrack = [
    { cohort: { id: "cohort-1", name: "Cohort 2026" }, track: { id: "track-1", name: "Design" } },
  ];
  const mentorsPage = (...items: ReturnType<typeof makeUser>[]) =>
    envelope({ items, page: 1, limit: 100, total: items.length, totalPages: 1 });
  const studentProfile = envelope(
    makeUser({
      id: "student-1",
      studentProfile: [
        {
          cohort: { id: "cohort-1", name: "Cohort 2026" },
          enrollment: [{ status: "ENROLLED", track: { id: "track-1", name: "Design" } }],
        },
      ],
    }),
  );

  function renderDialog(onReassign = vi.fn(async () => {})) {
    return renderWithClient(
      <ReassignStudentDialog
        student={{ id: "student-1", name: "Ozavize Bello", email: "oza@example.com" }}
        currentMentor={{ id: "mentor-1", name: "David Orobosa" }}
        open
        onOpenChange={() => {}}
        onReassign={onReassign}
      />,
    );
  }

  it("offers only other mentors on the student's cohort and track", async () => {
    mockApi({
      "GET /admin/users/student-1": studentProfile,
      "GET /admin/users": mentorsPage(
        mentor,
        makeUser({ id: "mentor-2", name: "Kemi Ade", role: "MENTOR", mentorTrack: onTrack }),
        makeUser({
          id: "mentor-3",
          name: "Femi Lawal",
          role: "MENTOR",
          mentorTrack: [
            { cohort: { id: "cohort-1", name: "Cohort 2026" }, track: { id: "track-2", name: "Backend" } },
          ],
        }),
      ),
    });
    const onReassign = vi.fn(async () => {});
    const { user } = renderDialog(onReassign);

    expect(screen.getByLabelText("Current mentor")).toHaveValue("David Orobosa");
    const submit = screen.getByRole("button", { name: "Reassign student" });
    expect(submit).toBeDisabled();

    await screen.findByText("Select a mentor");
    await user.click(screen.getByRole("combobox", { name: /New mentor/ }));
    expect(await screen.findByRole("option", { name: "Kemi Ade" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "David Orobosa" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Femi Lawal" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("option", { name: "Kemi Ade" }));
    await user.click(submit);
    expect(onReassign).toHaveBeenCalledWith("mentor-2");
  });

  it("says so when no other mentor is on the student's track", async () => {
    mockApi({
      "GET /admin/users/student-1": studentProfile,
      "GET /admin/users": mentorsPage(mentor),
    });
    renderDialog();

    expect(await screen.findByText("No other mentors on this student’s track")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reassign student" })).toBeDisabled();
  });
});
