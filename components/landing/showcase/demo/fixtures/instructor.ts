import type { InstructorTrack } from "@/lib/instructor";
import { CURRICULA, ADMIN_COHORTS, ADMIN_TRACKS } from "@/components/landing/showcase/demo/fixtures/admin";
import { at, COHORT, email, fullName, INSTRUCTORS, MENTORS, STUDENTS } from "@/components/landing/showcase/demo/fixtures/data";
import { STUDENT_ASSIGNMENTS, STUDENT_TOPICS } from "@/components/landing/showcase/demo/fixtures/student";
import { type MockRoute, ok, page } from "@/components/landing/showcase/demo/mock-fetch";

const ME = INSTRUCTORS[0];
const myTrack = ADMIN_TRACKS.find((track) => track.id === ME.track)!;
const cohort = ADMIN_COHORTS[0];

export const INSTRUCTOR_TRACKS = [
  {
    id: `it-${ME.id}`,
    instructorId: ME.id,
    trackId: myTrack.id,
    cohortId: COHORT.id,
    track: myTrack,
    cohort: { ...cohort, totalWeeks: 26, currentWeek: 10, phase: "IN_PROGRESS", percentComplete: 38 },
    counts: { students: STUDENTS.filter((s) => s.track === ME.track).length, modules: 6, lessons: 24, assignments: 8 },
  },
] as unknown as InstructorTrack[];

const myCurricula = CURRICULA.filter((curriculum) => curriculum.trackId === ME.track).map((curriculum) => ({
  ...curriculum,
  track: myTrack,
  _count: { topics: 6 },
}));

const myStudents = STUDENTS.filter((student) => student.track === ME.track);

const STUDENT_LIST = myStudents.map((student) => ({
  id: `profile-${student.id}`,
  enrollmentId: `enrollment-${student.id}`,
  user: {
    id: student.id,
    name: fullName(student),
    email: email(student),
    status: "ACTIVE",
    onboardingStatus: student.invited ? "INVITED" : "COMPLETED",
  },
}));

const studentRef = (student: (typeof myStudents)[number]) => ({
  id: `profile-${student.id}`,
  cohort: { id: COHORT.id, name: COHORT.name },
  user: { id: student.id, name: fullName(student), email: email(student) },
});

const TASK_TITLES = ["Share your prototype in the design channel", "Book a portfolio review", "Read: Don Norman, chapter 2", "Post your test notes"];
const TASK_STATUSES = ["SUBMITTED", "PENDING", "REVIEWED", "SUBMITTED", "IN_PROGRESS", "PENDING"];
const WEEKLY_TASKS = myStudents.flatMap((student, index) =>
  TASK_TITLES.slice(0, 2).map((title, taskIndex) => {
    const status = TASK_STATUSES[(index + taskIndex) % TASK_STATUSES.length];
    return {
      id: `iweekly-${student.id}-${taskIndex}`,
      title,
      description: "This week's mentorship task.",
      dueDate: at(2 + taskIndex, 22, 59),
      status,
      submissionLink: status === "SUBMITTED" || status === "REVIEWED" ? "https://www.figma.com/" : null,
      submittedAt: status === "SUBMITTED" || status === "REVIEWED" ? at(-index % 3, 15) : null,
      reviewedAt: status === "REVIEWED" ? at(0, 10) : null,
      feedback: status === "REVIEWED" ? "Good progress." : null,
      createdAt: at(-5),
      updatedAt: at(-index % 3),
      topic: null,
      student: studentRef(student),
      instructor: { id: MENTORS[0].id, name: fullName(MENTORS[0]), email: email(MENTORS[0]) },
      isLate: false,
    };
  }),
);

/* The tree is the student's curriculum, seen from the teaching side. */
const TREE = {
  ...myCurricula[0],
  topics: STUDENT_TOPICS.map((topic) => ({
    ...topic,
    publishStatus: "PUBLISHED",
    instructorUnlocked: topic.lock?.instructorUnlocked ?? false,
    prerequisites: [],
    resources: [],
    assignments: (topic.assignments ?? []).map((assignment) => ({
      ...assignment,
      studentAssignment: undefined,
      type: "PROJECT",
      mode: "INDIVIDUAL",
      _count: { performanceStandards: 0 },
    })),
    lessons: topic.lessons.map(({ lock, ...lesson }) => ({
      ...lesson,
      publishStatus: "PUBLISHED",
      instructorUnlocked: lock?.instructorUnlocked ?? false,
    })),
  })),
};

type SubmissionStatus = "SUBMITTED" | "UNDER_REVIEW" | "GRADED" | "MISSED" | "ASSIGNED";

/* Earlier assignments are graded, the wireframes wait for review, and the next
   two are just starting to come in (Seyi, the demo student, hasn't sent them yet). */
function submissionsFor(assignmentId: string) {
  const index = STUDENT_ASSIGNMENTS.findIndex((item) => item.id === assignmentId);
  const assignment = STUDENT_ASSIGNMENTS[index] ?? STUDENT_ASSIGNMENTS[0];
  return myStudents
    .filter((student) => !student.invited)
    .map((student, studentIndex) => {
      const graded = index < 3;
      const status: SubmissionStatus = graded
        ? "GRADED"
        : index === 3
          ? studentIndex === 4
            ? "ASSIGNED"
            : "SUBMITTED"
          : index === 4 && (studentIndex === 1 || studentIndex === 3)
            ? "SUBMITTED"
            : "ASSIGNED";
      const submitted = status !== "ASSIGNED";
      return {
        id: `isub-${assignmentId}-${student.id}`,
        assignmentId,
        studentProfileId: `profile-${student.id}`,
        enrollmentId: `enrollment-${student.id}`,
        submissionType: "LINK",
        linkUrl: submitted ? "https://www.figma.com/" : null,
        fileUrl: null,
        fileName: null,
        fileSizeBytes: null,
        textContent: null,
        note: submitted ? "Here's my file. I focused on the empty states this time." : null,
        status,
        submittedAt: submitted ? at(-1 - studentIndex, 18) : null,
        missedAt: null,
        isLate: false,
        score: graded ? 72 + ((studentIndex * 7) % 25) : null,
        feedback: graded ? "Solid work. Tighten the hierarchy on the key screens." : null,
        reviewedAt: graded ? at(-2) : null,
        createdAt: at(-10),
        updatedAt: at(-1),
        assignment: {
          id: assignment.id,
          title: assignment.title,
          dueAt: assignment.dueAt,
          submissionType: "LINK",
          instructions: assignment.instructions,
          submissionLabel: assignment.submissionLabel,
          maxScore: 100,
          attachments: [],
        },
        studentProfile: {
          id: `profile-${student.id}`,
          userId: student.id,
          user: { id: student.id, name: fullName(student), email: email(student), image: null },
        },
        enrollment: { id: `enrollment-${student.id}`, cohortId: COHORT.id, cohort: { id: COHORT.id, name: COHORT.name } },
        reviewer: graded ? { id: ME.id, name: fullName(ME) } : null,
      };
    });
}

const allSubmissions = () => STUDENT_ASSIGNMENTS.flatMap((assignment) => submissionsFor(assignment.id));

export const instructorRoutes: MockRoute[] = [
  ["GET", /^\/instructor\/tracks$/, () => ok(INSTRUCTOR_TRACKS)],
  ["GET", /^\/instructor\/curriculums$/, () => ok(myCurricula)],
  ["GET", /^\/instructor\/curriculums\/([^/]+)$/, () => ok(myCurricula[0])],
  ["GET", /^\/instructor\/curriculums\/[^/]+\/tree$/, () => ok(TREE)],
  ["GET", /^\/instructor\/curriculums\/[^/]+\/topics$/, () => ok(TREE.topics)],
  ["GET", /^\/instructor\/students$/, () => ok(STUDENT_LIST)],
  [
    "GET",
    /^\/instructor\/weekly-tasks$/,
    ({ query }) => {
      const status = query.get("status");
      const items = WEEKLY_TASKS.filter((task) => !status || task.status === status);
      const limit = Number(query.get("limit") ?? 20) || 20;
      return ok({ items: items.slice(0, limit), page: 1, limit, total: items.length, totalPages: Math.ceil(items.length / limit) || 1 });
    },
  ],
  ["GET", /^\/instructor\/assignments\/([^/]+)\/submissions$/, ({ query }, [, id]) => page(submissionsFor(id), query)],
  [
    "GET",
    /^\/instructor\/submissions\/([^/]+)$/,
    (_, [, id]) => ok(allSubmissions().find((item) => item.id === id) ?? allSubmissions()[0]),
  ],
  [
    "POST",
    /^\/instructor\/submissions\/([^/]+)\/review$/,
    ({ body }, [, id]) => {
      const submission = allSubmissions().find((item) => item.id === id) ?? allSubmissions()[0];
      const review = (body ?? {}) as { outcome?: string; score?: number; feedback?: string };
      const status = review.outcome === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : review.score != null ? "GRADED" : "UNDER_REVIEW";
      return ok({ ...submission, ...review, status, reviewedAt: new Date().toISOString() });
    },
  ],
];
