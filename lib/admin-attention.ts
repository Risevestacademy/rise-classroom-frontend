import { queryOptions } from "@tanstack/react-query";

import type { CohortStatus } from "@/app/admin/cohorts/cohort-data";
import type { CurriculumRecord } from "@/features/curriculum/types";
import { listUsers, type Cohort } from "@/lib/admin";
import { api, type Envelope } from "@/lib/api";
import { daysUntil, listInstructorTracks, uiStatus } from "@/lib/cohorts";

export type AttentionTone = "error" | "warning" | "info";

export type AttentionItem = {
  id: string;
  tone: AttentionTone;
  kind: "students" | "staffing" | "curriculum" | "invites" | "cohort";
  title: string;
  subtitle: string;
  href: string;
};

/** What the attention list is worked out from, for one cohort. */
export type AttentionSnapshot = {
  cohort: { id: string; name: string; status: CohortStatus; daysLeft: number };
  instructorTrackIds: Set<string>;
  mentorTrackIds: Set<string>;
  publishedCurriculumTrackIds: Set<string>;
  invited: { students: number; instructors: number; mentors: number };
  /** How many instructors and mentors each track has, by track id. */
  staffByTrack: Map<string, { instructors: number; mentors: number }>;
};

/** Cohorts ending within this many days are flagged. */
const endingSoonDays = 14;

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** "Frontend", "Frontend and Design", "Frontend, Design and 2 more". */
function nameList(names: string[]) {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}

/**
 * What an admin should look at in the selected cohort, most urgent first:
 * tracks with nobody to teach or mentor them, tracks without a published
 * curriculum, invites nobody has accepted and a cohort about to end.
 * `tracks` are the tracks the cohort runs.
 */
export function attentionItems(
  snapshot: AttentionSnapshot,
  tracks: { id: string; name: string }[],
): AttentionItem[] {
  const { cohort } = snapshot;
  const items: AttentionItem[] = [];
  const cohortHref = `/admin/cohorts/${cohort.id}`;

  const trackGap = (
    id: string,
    kind: AttentionItem["kind"],
    tone: AttentionTone,
    covered: Set<string>,
    what: string,
    href: string,
  ) => {
    const names = tracks.filter((track) => !covered.has(track.id)).map((track) => track.name);
    if (names.length === 0) return;
    items.push({
      id,
      kind,
      tone,
      title:
        names.length === 1
          ? `${names[0]} has no ${what}`
          : `${names.length} tracks have no ${what}`,
      subtitle: names.length === 1 ? `In ${cohort.name}` : nameList(names),
      href,
    });
  };

  trackGap(
    "no-instructor",
    "staffing",
    "error",
    snapshot.instructorTrackIds,
    "instructor",
    `${cohortHref}?tab=instructors`,
  );
  trackGap(
    "no-curriculum",
    "curriculum",
    "error",
    snapshot.publishedCurriculumTrackIds,
    "published curriculum",
    "/admin/curriculum",
  );
  trackGap(
    "no-mentor",
    "staffing",
    "warning",
    snapshot.mentorTrackIds,
    "mentor",
    `${cohortHref}?tab=mentors`,
  );

  const pending = [
    {
      id: "students-invited",
      count: snapshot.invited.students,
      noun: ["student", "students"],
      href: "/admin/students?onboardingStatus=INVITED",
    },
    {
      id: "instructors-invited",
      count: snapshot.invited.instructors,
      noun: ["instructor", "instructors"],
      href: `${cohortHref}?tab=instructors`,
    },
    {
      id: "mentors-invited",
      count: snapshot.invited.mentors,
      noun: ["mentor", "mentors"],
      href: `${cohortHref}?tab=mentors`,
    },
  ] as const;
  for (const row of pending) {
    if (row.count === 0) continue;
    items.push({
      id: row.id,
      kind: "invites",
      tone: "info",
      title: `${plural(row.count, row.noun[0], row.noun[1])} yet to accept their invite`,
      subtitle: "You can resend the invite from their profile",
      href: row.href,
    });
  }

  if (cohort.status === "active" && cohort.daysLeft <= endingSoonDays) {
    items.push({
      id: "cohort-ending",
      kind: "cohort",
      tone: "warning",
      title:
        cohort.daysLeft <= 0
          ? `${cohort.name} ends today`
          : `${cohort.name} ends in ${plural(cohort.daysLeft, "day", "days")}`,
      subtitle: "Wrap up grading and reviews before it closes",
      href: cohortHref,
    });
  }

  return items;
}

/* Staff lists are short, so one page of 100 covers them. */
const staffPage = { limit: 100 } as const;

/**
 * Six small requests at once, rather than the cohort's full people lists:
 * the cohort, its staff assignments, mentors (to tell them from instructors),
 * instructors yet to join, the count of students yet to join and the
 * published curricula.
 */
async function getAttentionSnapshot(cohortId: string): Promise<AttentionSnapshot> {
  const [{ data: cohort }, assignments, mentors, invitedInstructors, invitedStudents, curricula] =
    await Promise.all([
      api.get<Envelope<Cohort>>(`/admin/cohorts/${cohortId}`),
      listInstructorTracks(cohortId),
      listUsers({ role: "MENTOR", ...staffPage }),
      listUsers({ role: "INSTRUCTOR", onboardingStatus: "INVITED", ...staffPage }),
      listUsers({ role: "STUDENT", cohortId, onboardingStatus: "INVITED", limit: 1 }),
      api.get<Envelope<CurriculumRecord[]>>("/admin/curriculums", {
        query: { cohortId, publishStatus: "PUBLISHED" },
      }),
    ]);

  const mentorStatus = new Map(mentors.items.map((user) => [user.id, user.onboardingStatus]));
  const invitedInstructorIds = new Set(invitedInstructors.items.map((user) => user.id));
  const onCohort = assignments.filter((assignment) => assignment.cohortId === cohortId);
  const mentorRows = onCohort.filter((assignment) => mentorStatus.has(assignment.instructorId));
  const instructorRows = onCohort.filter((assignment) => !mentorStatus.has(assignment.instructorId));
  const distinctInvited = (rows: typeof onCohort, invited: (id: string) => boolean) =>
    new Set(rows.map((row) => row.instructorId).filter(invited)).size;
  const peoplePerTrack = (rows: typeof onCohort) => {
    const people = new Map<string, Set<string>>();
    for (const row of rows) {
      people.set(row.trackId, (people.get(row.trackId) ?? new Set()).add(row.instructorId));
    }
    return people;
  };
  const instructorsPerTrack = peoplePerTrack(instructorRows);
  const mentorsPerTrack = peoplePerTrack(mentorRows);
  const staffByTrack = new Map(
    [...new Set(onCohort.map((row) => row.trackId))].map((trackId) => [
      trackId,
      {
        instructors: instructorsPerTrack.get(trackId)?.size ?? 0,
        mentors: mentorsPerTrack.get(trackId)?.size ?? 0,
      },
    ]),
  );

  return {
    cohort: {
      id: cohort.id,
      name: cohort.name,
      status: uiStatus(cohort),
      daysLeft: daysUntil(cohort.endDate),
    },
    instructorTrackIds: new Set(instructorRows.map((row) => row.trackId)),
    mentorTrackIds: new Set(mentorRows.map((row) => row.trackId)),
    publishedCurriculumTrackIds: new Set(curricula.data.map((record) => record.trackId)),
    invited: {
      students: invitedStudents.total,
      instructors: distinctInvited(instructorRows, (id) => invitedInstructorIds.has(id)),
      mentors: distinctInvited(mentorRows, (id) => mentorStatus.get(id) === "INVITED"),
    },
    staffByTrack,
  };
}

export const attentionQueries = {
  snapshot: (cohortId: string) =>
    queryOptions({
      queryKey: ["admin", "attention", cohortId] as const,
      queryFn: () => getAttentionSnapshot(cohortId),
      enabled: cohortId.length > 0,
    }),
};
