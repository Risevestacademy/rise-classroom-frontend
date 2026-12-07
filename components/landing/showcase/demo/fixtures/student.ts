import type { WeeklyTask } from "@/lib/instructor";
import type { TrackProgress } from "@/lib/student";
import type { StudentAssignment, StudentSubmission } from "@/lib/student-assignments";
import type { Curriculum, CurriculumTopic } from "@/lib/student-lessons";
import {
  at,
  COHORT,
  email,
  fullName,
  INSTRUCTORS,
  MENTORS,
  STUDENTS,
  TRACKS,
} from "@/components/landing/showcase/demo/fixtures/data";
import { type MockRoute, ok, page } from "@/components/landing/showcase/demo/mock-fetch";

const ME = STUDENTS[0];
const TRACK = TRACKS[0];
const ENROLLMENT_ID = "enrollment-seyi";
const CURRICULUM_ID = `curriculum-${TRACK.id}`;

type ModuleSeed = { title: string; description: string; outcomes: string[]; lessons: [string, string][] };

const MODULES: ModuleSeed[] = [
  {
    title: "Foundations of Product Design",
    description: "What product designers do, how teams work and how to think in problems, not screens.",
    outcomes: ["Explain the product design process", "Frame a problem before designing for it"],
    lessons: [
      ["What product design is", "Roles, deliverables and how design fits into a product team."],
      ["Design thinking in practice", "Empathise, define, ideate, prototype and test, with real examples."],
      ["Framing the problem", "Problem statements, constraints and success measures."],
      ["Your design toolkit", "A tour of Figma, FigJam and the plugins you'll use every day."],
    ],
  },
  {
    title: "User Research",
    description: "Learn who you're designing for through interviews, surveys and synthesis.",
    outcomes: ["Plan and run user interviews", "Turn findings into insights and personas"],
    lessons: [
      ["Planning a research study", "Goals, questions, participants and a simple research plan."],
      ["Running user interviews", "Open questions, follow-ups and staying neutral."],
      ["Affinity mapping", "Clustering notes into themes the team can act on."],
      ["Personas and journey maps", "Communicating who you're designing for."],
    ],
  },
  {
    title: "Information Architecture",
    description: "Structure content so people can find what they need.",
    outcomes: ["Run a card sort", "Design clear navigation and user flows"],
    lessons: [
      ["Content inventories", "Auditing what exists before restructuring it."],
      ["Card sorting", "Open and closed sorts and reading the results."],
      ["Sitemaps and navigation", "Global, local and contextual navigation patterns."],
      ["User flows", "Mapping the steps to complete a task."],
    ],
  },
  {
    title: "Wireframing and Prototyping",
    description: "From sketches to clickable prototypes you can test.",
    outcomes: ["Wireframe at the right fidelity", "Build interactive prototypes in Figma"],
    lessons: [
      ["Sketching ideas fast", "Crazy 8s and paper prototypes."],
      ["Low-fidelity wireframes", "Layout and hierarchy before visual polish."],
      ["Prototyping in Figma", "Flows, interactions and smart animate."],
      ["Testing your prototype", "Five-user tests and what to watch for."],
    ],
  },
  {
    title: "Visual Design",
    description: "Typography, colour, layout and the details that make interfaces feel right.",
    outcomes: ["Build a type and colour system", "Apply grids and spacing consistently"],
    lessons: [
      ["Typography and hierarchy", "Type scales, rhythm and reading order."],
      ["Colour and contrast", "Palettes that work and pass accessibility checks."],
      ["Layout and grids", "Columns, spacing systems and alignment."],
      ["Design systems basics", "Components, variants and tokens."],
    ],
  },
  {
    title: "Capstone Project",
    description: "Design an end-to-end product case study for your portfolio.",
    outcomes: ["Ship a complete case study", "Present your design decisions"],
    lessons: [
      ["Choosing your project", "Scoping a problem you can solve in six weeks."],
      ["Research and definition", "Applying the research toolkit to your brief."],
      ["Design and iteration", "From wireframes to a polished prototype."],
      ["Presenting your case study", "Telling the story of your work."],
    ],
  },
];

/** Done: the first three modules and all of the fourth but its last lesson. */
const DONE_LESSONS = 15;
/** Opened by the instructor so far. */
const UNLOCKED_MODULES = 5;

type AssignmentSeed = {
  module: number;
  title: string;
  description: string;
  dueDays: number;
  status: NonNullable<StudentAssignment["studentAssignment"]>["status"];
  score?: number;
  feedback?: string;
};

const ASSIGNMENT_SEEDS: AssignmentSeed[] = [
  { module: 0, title: "Problem statement for a campus app", description: "Write a problem statement and three success measures.", dueDays: -40, status: "GRADED", score: 92, feedback: "Sharp framing. Your success measures are specific and testable." },
  { module: 1, title: "Interview five users", description: "Run five interviews and share your affinity map.", dueDays: -26, status: "GRADED", score: 88, feedback: "Great synthesis. Push the 'why' further in the next round." },
  { module: 2, title: "Card sort for a recipe site", description: "Run an open card sort and propose a sitemap.", dueDays: -12, status: "GRADED", score: 84, feedback: "Clear sitemap. Consider fewer top-level items." },
  { module: 3, title: "Wireframe a booking app", description: "Wireframe the booking flow, from search to confirmation.", dueDays: -3, status: "SUBMITTED" },
  { module: 3, title: "Prototype and test", description: "Turn your wireframes into a prototype and test it with five people.", dueDays: 4, status: "ASSIGNED" },
  { module: 4, title: "Build a mini design system", description: "Type scale, colour palette and five core components.", dueDays: 11, status: "ASSIGNED" },
];

const assignmentId = (index: number) => `assignment-${index + 1}`;

function studentAssignment(seed: AssignmentSeed, index: number): StudentAssignment {
  return {
    id: assignmentId(index),
    title: seed.title,
    description: seed.description,
    instructions: {
      description: `${seed.description}\n\nShare a link to your Figma file or document. Keep your notes on the decisions you made; we'll discuss them in the next live session.`,
      guidelines: ["Show your process, not just the result", "Label every screen", "Share view access with your instructor"],
    },
    dueAt: at(seed.dueDays, 23, 59),
    submissionType: "LINK",
    submissionLabel: "Figma or document link",
    maxScore: 100,
    publishStatus: "PUBLISHED",
    lessonId: null,
    topicId: `topic-${seed.module + 1}`,
    attachments: [],
    createdAt: at(seed.dueDays - 10),
    updatedAt: at(seed.dueDays - 10),
    studentAssignment: {
      status: seed.status,
      submittedAt: seed.status === "ASSIGNED" ? null : at(seed.dueDays - 1, 18),
      missedAt: null,
    },
  };
}

export const STUDENT_ASSIGNMENTS = ASSIGNMENT_SEEDS.map(studentAssignment);

function submission(seed: AssignmentSeed, index: number): StudentSubmission | null {
  if (seed.status === "ASSIGNED") return null;
  return {
    id: `submission-${index + 1}`,
    assignmentId: assignmentId(index),
    enrollmentId: ENROLLMENT_ID,
    status: seed.status,
    submissionType: "LINK",
    linkUrl: "https://www.figma.com/",
    submittedAt: at(seed.dueDays - 1, 18),
    missedAt: null,
    score: seed.score ?? null,
    feedback: seed.feedback ?? null,
    reviewedAt: seed.score ? at(seed.dueDays + 2, 12) : null,
    updatedAt: at(seed.dueDays + 2, 12),
    assignment: { id: assignmentId(index), title: seed.title, dueAt: at(seed.dueDays, 23, 59), submissionType: "LINK", maxScore: 100 },
    reviewer: { name: fullName(INSTRUCTORS[0]) },
  };
}

const SUBMISSIONS = ASSIGNMENT_SEEDS.map(submission).filter((item): item is StudentSubmission => item !== null);

let lessonCount = 0;
const TOPICS: CurriculumTopic[] = MODULES.map((module, moduleIndex) => {
  const unlocked = moduleIndex < UNLOCKED_MODULES;
  const lessons = module.lessons.map(([title, description], lessonIndex) => {
    lessonCount += 1;
    const completed = lessonCount <= DONE_LESSONS;
    const id = `lesson-${moduleIndex + 1}-${lessonIndex + 1}`;
    return {
      id,
      topicId: `topic-${moduleIndex + 1}`,
      title,
      description,
      position: lessonIndex,
      lock: { instructorUnlocked: unlocked, unlocked, completed },
      counts: { assignments: 0, resources: 1 },
      resources: [],
      assignments: [],
      recordings: [],
    };
  });
  const assignments = STUDENT_ASSIGNMENTS.filter((item) => item.topicId === `topic-${moduleIndex + 1}`);
  return {
    id: `topic-${moduleIndex + 1}`,
    curriculumId: CURRICULUM_ID,
    title: module.title,
    description: module.description,
    position: moduleIndex,
    outcomes: module.outcomes,
    lock: { instructorUnlocked: unlocked, unlocked, completed: lessons.every((lesson) => lesson.lock.completed) },
    counts: { lessons: lessons.length, resources: lessons.length, assignments: assignments.length },
    lessons,
    assignments,
    resources: [],
  };
});

const CURRICULUM: Curriculum = {
  id: CURRICULUM_ID,
  trackId: TRACK.id,
  title: `${TRACK.name} Foundations`,
  description: "From research to a portfolio-ready case study: the full product design process, one module at a time.",
  status: "ONGOING",
  progressMode: "SEQUENTIAL",
  cohort: { id: COHORT.id, name: COHORT.name, year: COHORT.year },
  topics: TOPICS,
};

const currentTopic = TOPICS[3];
const currentLesson = currentTopic.lessons[3];

const PROGRESS: TrackProgress[] = [
  {
    enrollmentId: ENROLLMENT_ID,
    status: "ENROLLED",
    enrolledAt: COHORT.startDate,
    track: { id: TRACK.id, name: TRACK.name, description: TRACK.description },
    progress: { completedLessons: DONE_LESSONS, totalLessons: lessonCount, percentage: Math.round((DONE_LESSONS / lessonCount) * 100) },
    currentTopic: { id: currentTopic.id, title: currentTopic.title, position: currentTopic.position ?? 0 },
    currentLesson: { id: currentLesson.id, title: currentLesson.title, position: currentLesson.position },
    trackComplete: false,
  },
];

const mentor = MENTORS[0];
const studentRef = {
  id: "profile-seyi",
  cohort: { id: COHORT.id, name: COHORT.name },
  user: { id: ME.id, name: fullName(ME), email: email(ME) },
};

const WEEKLY_TASKS = [
  { title: "Share your prototype in the design channel", days: 2, status: "PENDING" },
  { title: "Book a portfolio review with your mentor", days: 4, status: "IN_PROGRESS" },
  { title: "Read: Don Norman, chapter 2", days: -1, status: "REVIEWED" },
].map((task, index) => ({
  id: `weekly-${index + 1}`,
  title: task.title,
  description: "Set by your mentor for this week.",
  dueDate: at(task.days, 22, 59),
  status: task.status,
  submissionLink: null,
  submittedAt: task.status === "REVIEWED" ? at(task.days - 1) : null,
  reviewedAt: task.status === "REVIEWED" ? at(task.days) : null,
  feedback: task.status === "REVIEWED" ? "Nice notes, keep going." : null,
  createdAt: at(-5),
  updatedAt: at(-1),
  topic: null,
  student: studentRef,
  instructor: { id: mentor.id, name: fullName(mentor), email: email(mentor) },
  isLate: false,
})) as unknown as WeeklyTask[];

function controlTower() {
  const weeks = 26;
  const current = 10;
  const weekStart = (n: number) => new Date(new Date(COHORT.startDate).getTime() + (n - 1) * 7 * 86_400_000);
  const week = (n: number) => ({
    weekNumber: n,
    weekStart: weekStart(n).toISOString(),
    weekEnd: new Date(weekStart(n + 1).getTime() - 1).toISOString(),
    isCurrent: n === current,
    status: n < current ? "COMPLETED" : n === current ? "IN_PROGRESS" : "PENDING",
    metricId: n < current ? `metric-${n}` : null,
  });
  const kpis = { summary: { totalCount: 0, achievedCount: 0, inProgressCount: 0, behindCount: 0, missedCount: 0, achievementRate: 0 }, items: [] };
  return {
    student: {
      ...studentRef,
      userId: ME.id,
      cohortId: COHORT.id,
      riskStatus: "SAFE",
      cohort: { id: COHORT.id, name: COHORT.name, startDate: COHORT.startDate, endDate: COHORT.endDate },
    },
    mentor: { id: "mentorship-seyi", active: true, assignedAt: at(-55), mentor: { id: mentor.id, name: fullName(mentor), email: email(mentor), role: "MENTOR" } },
    cohortSchedule: { startDate: COHORT.startDate, endDate: COHORT.endDate, totalWeeks: weeks, currentWeek: current, phase: "IN_PROGRESS" },
    selectedWeek: week(current - 1),
    timeline: Array.from({ length: weeks }, (_, index) => week(index + 1)),
    kpis,
    reflections: {
      reportingPeriod: { ...week(current - 1), status: "COMPLETED" },
      kpis,
      whatWentWell: { content: "Finished the wireframes early and tested them with two classmates.", contextKpis: [] },
      whatIWillDoDifferently: { content: "Start user testing sooner instead of polishing first.", contextKpis: [] },
      priorities: "Prototype the booking flow and run five tests.",
      mentorFeedback: "Strong week. Bring your test notes to our next check-in.",
      mentorMeetingOutcome: "Agreed to focus on the capstone brief.",
    },
    goals: [],
    recentWeeklyMetrics: [],
  };
}

const REFLECTIONS = [
  ["Finished the wireframes early and tested them with two classmates.", "Start user testing sooner instead of polishing first.", "Prototype the booking flow and run five tests."],
  ["Card sort results were clearer than I expected.", "Ask for feedback before the deadline, not after.", "Turn the sitemap into wireframes."],
  ["Ran all five interviews and found three strong themes.", "Write notes straight after each interview.", "Synthesise findings into personas."],
];

const WEEKLY_METRICS = REFLECTIONS.map(([well, differently, priorities], index) => {
  const start = at(-7 * (index + 1));
  return {
    id: `metric-${index + 1}`,
    studentId: "profile-seyi",
    weekStart: start,
    weekEnd: at(-7 * index - 1),
    goalSummary: priorities,
    progress: well,
    challenges: "Balancing the assignment with work.",
    priorities,
    whatWentWell: well,
    whatIWillDoDifferently: differently,
    mentorMeetingOutcome: "Agreed next steps with Tunde.",
    mentorFeedback: index === 0 ? null : "Good reflection. Keep the momentum.",
    status: "SUBMITTED",
    createdAt: start,
    updatedAt: start,
  };
});

export const studentRoutes: MockRoute[] = [
  ["GET", /^\/weekly-metrics\/student\/[^/]+$/, () => ok(WEEKLY_METRICS)],
  ["GET", /^\/student\/me\/progress$/, () => ok(PROGRESS)],
  [
    "GET",
    /^\/student\/weekly-tasks$/,
    ({ query }) => page(WEEKLY_TASKS.filter((task) => !query.get("status") || task.status === query.get("status")), query),
  ],
  ["GET", /^\/control-tower\/student$/, () => ok(controlTower())],
  ["GET", /^\/student\/enrollments\/[^/]+\/content$/, () => ok([CURRICULUM])],
  [
    "GET",
    /^\/student\/enrollments\/[^/]+\/lessons\/([^/]+)$/,
    (_, [, id]) => ok(TOPICS.flatMap((topic) => topic.lessons).find((lesson) => lesson.id === id) ?? TOPICS[0].lessons[0]),
  ],
  ["GET", /^\/student\/enrollments\/[^/]+\/submissions$/, ({ query }) => page(SUBMISSIONS, query)],
  ["GET", /^\/student\/assignments\/([^/]+)$/, (_, [, id]) => ok(STUDENT_ASSIGNMENTS.find((a) => a.id === id) ?? STUDENT_ASSIGNMENTS[0])],
  ["GET", /^\/student\/assignments\/([^/]+)\/submission$/, (_, [, id]) => ok(SUBMISSIONS.find((s) => s.assignmentId === id) ?? null)],
  [
    "POST",
    /^\/student\/assignments\/([^/]+)\/(submit|submission)$/,
    ({ body }, [, id, action]) => {
      const seed = STUDENT_ASSIGNMENTS.find((a) => a.id === id) ?? STUDENT_ASSIGNMENTS[0];
      return ok({
        id: `submission-${id}`,
        assignmentId: id,
        enrollmentId: ENROLLMENT_ID,
        status: action === "submit" ? "SUBMITTED" : "DRAFT",
        submissionType: "LINK",
        linkUrl: (body as { linkUrl?: string } | undefined)?.linkUrl ?? "https://www.figma.com/",
        submittedAt: action === "submit" ? new Date().toISOString() : null,
        updatedAt: new Date().toISOString(),
        assignment: { id, title: seed.title, dueAt: seed.dueAt, submissionType: "LINK", maxScore: 100 },
      });
    },
  ],
];

export { TOPICS as STUDENT_TOPICS };
