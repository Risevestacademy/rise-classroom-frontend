import type { AuthUser, Role } from "@/lib/auth";
import { type MockRoute } from "@/components/landing/showcase/demo/mock-fetch";
import type { DemoRole } from "@/components/landing/showcase/demo/protocol";
import { adminRoutes } from "@/components/landing/showcase/demo/fixtures/admin";
import { ADMIN, INSTRUCTORS, MENTORS, ORG, STUDENTS } from "@/components/landing/showcase/demo/fixtures/data";
import { instructorRoutes } from "@/components/landing/showcase/demo/fixtures/instructor";
import { mentorRoutes } from "@/components/landing/showcase/demo/fixtures/mentor";
import { sharedRoutes } from "@/components/landing/showcase/demo/fixtures/shared";
import { studentRoutes } from "@/components/landing/showcase/demo/fixtures/student";

/** Who the visitor is signed in as, for each role. */
const PEOPLE: Record<DemoRole, { id: string; first: string; last: string; role: Role }> = {
  admin: { ...ADMIN, role: "SUPERADMIN" },
  mentor: { ...MENTORS[0], role: "MENTOR" },
  instructor: { ...INSTRUCTORS[0], role: "INSTRUCTOR" },
  student: { ...STUDENTS[0], role: "STUDENT" },
};

export function demoUser(role: DemoRole): AuthUser {
  const { first, last, role: userRole } = PEOPLE[role];
  return {
    id: PEOPLE[role].id,
    name: `${first} ${last}`,
    firstName: first,
    lastName: last,
    email: `${first.toLowerCase()}@riseacademy.demo`,
    role: userRole,
    status: "ACTIVE",
    emailVerified: true,
    image: null,
    displayName: first,
    onboardingStatus: "COMPLETED",
    onboardedAt: "2026-09-01T09:00:00.000Z",
    organizationId: ORG.id,
    organizationName: ORG.name,
    createdAt: "2026-09-01T09:00:00.000Z",
    updatedAt: "2026-09-01T09:00:00.000Z",
  };
}

function sessionRoutes(role: DemoRole): MockRoute[] {
  const user = demoUser(role);
  return [
    [
      "GET",
      /^\/auth\/get-session$/,
      () => ({
        user,
        session: { id: "demo-session", userId: user.id, token: "demo", expiresAt: "2099-01-01T00:00:00.000Z" },
      }),
    ],
  ];
}

export function mockRoutesFor(role: DemoRole): MockRoute[] {
  const byRole: Record<DemoRole, MockRoute[]> = {
    admin: adminRoutes,
    mentor: mentorRoutes,
    instructor: instructorRoutes,
    student: studentRoutes,
  };
  const me = { admin: ADMIN, mentor: MENTORS[0], instructor: INSTRUCTORS[0], student: STUDENTS[0] }[role];
  const viewer = {
    role,
    id: me.id,
    track: "track" in me ? me.track : undefined,
    mentor: "mentor" in me ? me.mentor : undefined,
  };
  return [...sessionRoutes(role), ...sharedRoutes(viewer), ...byRole[role]];
}
