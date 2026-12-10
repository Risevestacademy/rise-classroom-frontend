import { queryOptions } from "@tanstack/react-query";

import {
  assignmentsFor,
  getAdminAccessErrorMessage,
  type AdminUser,
} from "@/lib/admin";
import { api, ApiError, type Envelope, type Paginated } from "@/lib/api";
import type { AssignedStudent } from "@/app/admin/mentors/[id]/profile-data";
import { formatJoined } from "@/app/admin/students/student-display";

export type MentorStatus = "active" | "pending" | "inactive";

export type Mentor = {
  id: string;
  name: string;
  email: string;
  track: string;
  studentsAssigned: number | null;
  status: MentorStatus;
  joined: string;
  user: AdminUser;
};

/** Active, pending (still invited) or inactive (suspended). */
export function mentorStatus(user: AdminUser): MentorStatus {
  if (user.status === "SUSPENDED") return "inactive";
  if (user.onboardingStatus === "INVITED") return "pending";
  return "active";
}

export function toMentor(user: AdminUser): Mentor {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    track: assignmentsFor(user).tracks.join(", ") || "--",
    studentsAssigned: user.assignedStudents ?? null,
    status: mentorStatus(user),
    joined: formatJoined(user),
    user,
  };
}

function listMentorsPage(cohortId: string | undefined, page: number) {
  return api
    .get<Envelope<Paginated<AdminUser>>>("/admin/users", {
      query: { role: "MENTOR", cohortId, page, limit: 100 },
    })
    .then(({ data }) => data);
}

/** Every mentor, so the page can search, filter and count them all. */
async function listMentors(cohortId?: string) {
  const first = await listMentorsPage(cohortId, 1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) =>
      listMentorsPage(cohortId, i + 2),
    ),
  );
  return [first, ...rest].flatMap((page) => page.items).map(toMentor);
}

/** One of a mentor's active mentees, from `GET /admin/users/{id}/mentees`. */
export type MentorStudent = {
  mentorshipId: string;
  assignedAt: string;
  studentProfileId: string;
  cohort: { id: string; name: string; year?: string };
  enrollment: { status: string; track?: { id: string; name: string } }[];
  user: {
    id: string;
    name: string;
    firstName: string;
    lastName: string;
    displayName?: string | null;
    email: string;
    phoneNumber?: string | null;
    image?: string | null;
    status: AdminUser["status"];
  };
};

export async function listMentees(mentorId: string) {
  const { data } = await api.get<Envelope<MentorStudent[]>>(
    `/admin/users/${mentorId}/mentees`,
  );
  return data;
}

/** A mentee as the mentor profile lists them, with progress once it loads. */
export function toAssignedStudent(
  mentee: MentorStudent,
  progress: number | null = null,
): AssignedStudent {
  return {
    id: mentee.user.id,
    name: mentee.user.name,
    email: mentee.user.email,
    image: mentee.user.image,
    status: mentee.user.status === "SUSPENDED" ? "inactive" : "active",
    progress,
    mentorshipId: mentee.mentorshipId,
  };
}

/** What a mentee's progress is worked out from. */
export function menteeProgressTarget(mentee: MentorStudent) {
  return {
    profileId: mentee.studentProfileId,
    cohortId: mentee.cohort.id,
    trackId: mentee.enrollment[0]?.track?.id ?? "",
  };
}

/** One of the signed-in mentor's active mentees, from `GET /mentors/my-mentees`. */
export type MyMentee = {
  id: string;
  assignedAt: string;
  student: {
    id: string;
    cohort: { id: string; name: string };
    user: { id: string; name: string; email: string; image?: string | null };
  };
};

export async function listMyMentees() {
  const { data } = await api.get<Envelope<MyMentee[]>>("/mentors/my-mentees");
  return data;
}

/**
 * The endpoint only returns active mentorships and no account status, so
 * every mentee shows as active. PENDING-BACKEND: mentors can't read lesson
 * progress, so progress stays unknown.
 */
export function toMyAssignedStudent(mentee: MyMentee): AssignedStudent {
  const { user } = mentee.student;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    status: "active",
    progress: null,
  };
}

export const myMenteesQuery = () =>
  queryOptions({
    queryKey: ["mentor", "mentees"] as const,
    queryFn: listMyMentees,
  });

export const mentorKeys = {
  // Under the users key, so inviting or editing a user refreshes it.
  list: (cohortId?: string) =>
    ["admin", "users", "mentors", cohortId] as const,
  mentees: (mentorId: string) =>
    ["admin", "users", "mentees", mentorId] as const,
};

export const mentorQueries = {
  list: (cohortId?: string) =>
    queryOptions({
      queryKey: mentorKeys.list(cohortId),
      queryFn: () => listMentors(cohortId),
    }),

  mentees: (mentorId: string) =>
    queryOptions({
      queryKey: mentorKeys.mentees(mentorId),
      queryFn: () => listMentees(mentorId),
    }),
};

export type MentorshipRecord = {
  id: string;
  mentorId: string;
  studentId: string;
  active: boolean;
  assignedAt: string;
  endedAt?: string | null;
};

/** The most active mentees a mentor can have. */
export const maxMentees = 4;

/**
 * Gives a student this mentor, replacing any mentor they had, so it both
 * assigns and reassigns. A mentor can have at most 4 active mentees.
 */
/** Ends a mentorship; the student no longer has this mentor. */
export const deactivateMentorship = (mentorshipId: string) =>
  api.patch<Envelope<MentorshipRecord>>(`/mentors/${mentorshipId}/deactivate`, {});

export function assignMentor(input: { mentorId: string; studentUserId: string }) {
  return api.post<Envelope<MentorshipRecord>>("/mentors/assign", input);
}

export function getAssignMentorErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  const accessMessage = getAdminAccessErrorMessage(error);
  if (accessMessage) return accessMessage;
  // The API explains capacity and cohort/track mismatches in its message.
  if (error.status === 400 && error.message) return error.message;
  if (error.status === 404) {
    return "We couldn't find this student. Refresh the page and try again.";
  }
  return "We couldn't assign the mentor. Please try again.";
}

/** One of the signed-in mentor's students in a cohort and track, with the enrollment id. */
export type MentorTrackStudent = {
  id: string;
  user: { id: string; name: string; email: string };
  enrollmentId: string;
};

export const mentorTrackStudentsQuery = (cohortId: string, trackId: string) =>
  queryOptions({
    queryKey: ["mentor", "students", cohortId, trackId] as const,
    queryFn: async () => {
      const { data } = await api.get<Envelope<MentorTrackStudent[]>>("/mentor/students", {
        query: { cohortId, trackId },
      });
      return data;
    },
    enabled: Boolean(cohortId && trackId),
    staleTime: 5 * 60_000,
  });
