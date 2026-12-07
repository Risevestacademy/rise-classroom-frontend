import type { MyMentee } from "@/lib/mentors";
import { at, COHORT, email, fullName, MENTORS, STUDENTS } from "@/components/landing/showcase/demo/fixtures/data";
import { type MockRoute, ok } from "@/components/landing/showcase/demo/mock-fetch";

const ME = MENTORS[0];

export const MY_MENTEES: MyMentee[] = STUDENTS.filter((student) => student.mentor === ME.id).map((student, index) => ({
  id: `mentorship-${student.id}`,
  assignedAt: at(-55 + index),
  student: {
    id: `profile-${student.id}`,
    cohort: { id: COHORT.id, name: COHORT.name },
    user: { id: student.id, name: fullName(student), email: email(student), image: null },
  },
}));

export const mentorRoutes: MockRoute[] = [["GET", /^\/mentors\/my-mentees$/, () => ok(MY_MENTEES)]];
