import type {
  AssignmentSubmission,
  CurriculumAssignment,
} from "@/features/curriculum/types";
import {
  atRiskStudents,
  formatRate,
  sessionRate,
  summarizeCohortTrack,
  type CohortTrackEngagement,
  type EngagementSummary,
} from "@/lib/engagement";
import type {
  InstructorCurriculumProgressEnrollment,
  InstructorEnrollmentCurriculumProgress,
  InstructorStudentCurriculumProgress,
} from "@/lib/instructor";

export type ProgressStudent = {
  id: string;
  name: string;
  email: string;
  progress: number | null;
  grade: number | null;
  attendance: number | null;
  attendanceDetail: string;
  modules?: ProgressModule[];
};

export type AttentionStudent = {
  id: string;
  name: string;
  email: string;
  progress: number | null;
  riskReason: string;
};

export type ProgressModule = {
  id: string;
  name: string;
  percentage: number | null;
  completedLessons: number;
  totalLessons: number;
};

export type LessonStatus = "Completed" | "Incomplete";

export type Lesson = {
  id: string;
  module: string;
  title: string;
  date: string;
  status: LessonStatus;
};

export type ProgressChartPoint = { label: string; progress: number };

export function progressStudentFromApi(
  student: InstructorStudentCurriculumProgress,
  enrollment?: InstructorCurriculumProgressEnrollment,
  assignments: CurriculumAssignment[] = [],
  submissions: (AssignmentSubmission[] | undefined)[] = [],
  engagement?: Pick<EngagementSummary, "sessionsPresent" | "totalSessions">,
): ProgressStudent {
  return {
    id: student.userId,
    name: student.name || `${student.firstName} ${student.lastName}`.trim(),
    email: student.email,
    progress: student.percentage,
    grade: gradeForStudent(
      enrollment?.studentProfileId,
      assignments,
      submissions,
    ),
    attendance: engagement ? sessionRate(engagement) : null,
    attendanceDetail: engagement
      ? attendanceDetail(engagement)
      : "No sessions this month",
  };
}

function attendanceDetail(
  summary: Pick<EngagementSummary, "sessionsPresent" | "totalSessions">,
) {
  return summary.totalSessions > 0
    ? `${summary.sessionsPresent}/${summary.totalSessions} sessions this month`
    : "No sessions this month";
}

function gradeForStudent(
  studentProfileId: string | undefined,
  assignments: CurriculumAssignment[],
  submissions: (AssignmentSubmission[] | undefined)[],
): number | null {
  if (!studentProfileId) return null;
  const now = Date.now();

  const percentages = assignments.flatMap(({ assignment }, index) => {
    const studentSubmissions = (submissions[index] ?? []).filter(
      (item) => item.studentProfileId === studentProfileId,
    );
    const gradedSubmission = studentSubmissions.find(
      (item) =>
        (item.status === "GRADED" || item.status === "REVIEWED") &&
        item.score !== null,
    );
    if (gradedSubmission && gradedSubmission.score !== null) {
      if (assignment.maxPoints <= 0) return [];
      return [(gradedSubmission.score / assignment.maxPoints) * 100];
    }

    const hasNoSubmittedWork = studentSubmissions.every(
      (item) =>
        item.status === "ASSIGNED" ||
        item.status === "DRAFT" ||
        item.status === "MISSED",
    );
    const dueAt = assignment.dueAt ? Date.parse(assignment.dueAt) : Number.NaN;
    if (
      hasNoSubmittedWork &&
      assignment.maxPoints > 0 &&
      Number.isFinite(dueAt) &&
      dueAt < now
    ) {
      return [0];
    }

    return [];
  });

  return percentages.length > 0
    ? Math.round(
        percentages.reduce((total, percentage) => total + percentage, 0) /
          percentages.length,
      )
    : null;
}

export function averageStudentGrade(students: ProgressStudent[]) {
  const graded = students.flatMap((student) =>
    student.grade === null ? [] : [student.grade],
  );
  return graded.length > 0
    ? Math.round(graded.reduce((total, grade) => total + grade, 0) / graded.length)
    : null;
}

export function enrollmentForTrack(
  student: InstructorStudentCurriculumProgress,
  cohortId: string,
  trackId: string,
) {
  return student.enrollments.find(
    (enrollment) =>
      enrollment.cohort.id === cohortId && enrollment.track.id === trackId,
  );
}

export function progressModules(
  details: (InstructorEnrollmentCurriculumProgress | undefined)[],
): ProgressModule[] {
  const modules = new Map<
    string,
    { name: string; completedLessons: number; totalLessons: number }
  >();

  details.forEach((detail) => {
    detail?.curricula.forEach((curriculum) =>
      curriculum.modules.forEach((module) => {
        const current = modules.get(module.id) ?? {
          name: module.title,
          completedLessons: 0,
          totalLessons: 0,
        };
        current.completedLessons += module.completedLessons;
        current.totalLessons += module.totalLessons;
        modules.set(module.id, current);
      }),
    );
  });

  return Array.from(modules, ([id, module]) => ({
    id,
    ...module,
    percentage:
      module.totalLessons > 0
        ? Math.round((module.completedLessons / module.totalLessons) * 100)
        : null,
  }));
}

export function lessonsFromDetail(
  detail?: InstructorEnrollmentCurriculumProgress,
): Lesson[] {
  return (
    detail?.curricula.flatMap((curriculum) =>
      curriculum.modules.flatMap((module) =>
        module.lessons.map((lesson) => ({
          id: lesson.id,
          module: module.title,
          title: lesson.title,
          date: "",
          status: lesson.completed ? "Completed" : "Incomplete",
        })),
      ),
    ) ?? []
  );
}

export function chartDataFromDetail(
  detail?: InstructorEnrollmentCurriculumProgress,
): ProgressChartPoint[] {
  return lessonsFromDetail(detail).map((lesson) => ({
    label: lesson.title,
    progress: lesson.status === "Completed" ? 100 : 0,
  }));
}

export function classChartData(
  details: (InstructorEnrollmentCurriculumProgress | undefined)[],
): ProgressChartPoint[] {
  const lessons = new Map<
    string,
    { label: string; completed: number; total: number }
  >();

  details.forEach((detail) => {
    const seenLessonIds = new Set<string>();
    detail?.curricula.forEach((curriculum) =>
      curriculum.modules.forEach((module) =>
        module.lessons.forEach((lesson) => {
          if (seenLessonIds.has(lesson.id)) return;
          seenLessonIds.add(lesson.id);
          const current = lessons.get(lesson.id) ?? {
            label: lesson.title,
            completed: 0,
            total: 0,
          };
          current.completed += Number(lesson.completed);
          current.total += 1;
          lessons.set(lesson.id, current);
        }),
      ),
    );
  });

  return Array.from(lessons.values(), (lesson) => ({
    label: lesson.label,
    progress: Math.round((lesson.completed / lesson.total) * 100),
  }));
}

export function summarizeProgressAttendance(engagement: CohortTrackEngagement) {
  const { rate, sessionsPresent, totalSessions } =
    summarizeCohortTrack(engagement);
  return {
    rate,
    detail:
      totalSessions > 0
        ? `${sessionsPresent}/${totalSessions} student-sessions this month`
        : "No sessions this month",
  };
}

export function attentionStudentsFromEngagement(
  engagement: CohortTrackEngagement,
  progressStudents: ProgressStudent[],
): AttentionStudent[] {
  const progressByStudent = new Map(
    progressStudents.map(({ id, progress }) => [id, progress]),
  );

  return atRiskStudents(engagement.students).map(({ student, rate }) => ({
    id: student.userId,
    name: student.name,
    email: student.email,
    progress: progressByStudent.get(student.userId) ?? null,
    riskReason: `${formatRate(rate)} engagement this month`,
  }));
}
