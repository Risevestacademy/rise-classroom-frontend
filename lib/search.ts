import * as React from "react";
import { useQueries, useQuery } from "@tanstack/react-query";

import { curriculumApis } from "@/features/curriculum/api";
import type {
  CurriculumModule,
  CurriculumRecord,
} from "@/features/curriculum/types";
import {
  adminQueries,
  type AdminUser,
  type Cohort,
  type Track,
} from "@/lib/admin";
import { api, type Envelope } from "@/lib/api";
import { cohortLabel } from "@/lib/cohorts";
import {
  instructorQueries,
  type InstructorStudent,
  type InstructorTrack,
} from "@/lib/instructor";
import { liveSessionQueries, type LiveSession } from "@/lib/live-sessions";
import { myMenteesQuery, type MyMentee } from "@/lib/mentors";
import {
  isAwaitingSetup,
  platformQueries,
  type Academy,
  type ApplicationStatus,
  type OrganizationApplication,
} from "@/lib/platform";
import { studentQueries } from "@/lib/student";
import { assignmentHref } from "@/lib/student-assignments";
import {
  flattenTopics,
  isUnlocked,
  lessonHref,
  lessonQueries,
  moduleHref,
  topicAssignments,
  type CurriculumTopic,
} from "@/lib/student-lessons";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { useDebounced } from "@/lib/use-debounced";

export const searchGroups = [
  { value: "people", label: "People" },
  { value: "cohorts", label: "Cohorts" },
  { value: "tracks", label: "Tracks" },
  { value: "curriculum", label: "Curriculum" },
  { value: "sessions", label: "Live sessions" },
] as const;

/* Students also search their assignments on their own, since that's where their work is.
   The platform admin searches academies and their applications. */
export type SearchGroup =
  | (typeof searchGroups)[number]["value"]
  | "assignments"
  | "academies"
  | "requests";

/* Whose search it is. Each area searches only what its role can open, and links into its own pages. */
export type SearchScope = "admin" | "instructor" | "mentor" | "student" | "platform-admin";

const searchScopeNames: readonly string[] = [
  "admin",
  "instructor",
  "mentor",
  "student",
  "platform-admin",
];

/* The scope for an area's root path, e.g. "/mentor", or null where the area has no search. */
export function searchScopeOf(basePath: string) {
  const name = basePath.replace(/^\//, "");
  return searchScopeNames.includes(name) ? (name as SearchScope) : null;
}

type ScopeConfig = {
  groups: readonly { value: SearchGroup; label: string }[];
  /* The top bar box's accessible name. */
  label: string;
  /* Under the search page's title before anything is typed. */
  intro: string;
  startTitle: string;
  /* What the empty results suggest searching for. */
  searchable: string;
  /* Under the results, about how people are matched. Empty where no people are searched. */
  peopleNote: string;
  /* The search page's own box, shown on small screens. */
  placeholder: string;
};

export const searchScopes: Record<SearchScope, ScopeConfig> = {
  admin: {
    groups: searchGroups,
    label: "Search people, cohorts, curriculum and sessions",
    intro: "Find people, cohorts, tracks, curriculum and live sessions.",
    startTitle: "Search the academy",
    searchable:
      "You can search names and emails, cohorts, tracks, curriculum content and live session titles.",
    peopleNote: "People are matched by name or email.",
    placeholder: "Search people, cohorts, curriculum…",
  },
  instructor: {
    groups: [
      { value: "people", label: "Students" },
      { value: "tracks", label: "My tracks" },
      { value: "curriculum", label: "Curriculum" },
      { value: "sessions", label: "Live sessions" },
    ],
    label: "Search students, tracks, curriculum and sessions",
    intro: "Find your students, tracks, curriculum and live sessions.",
    startTitle: "Search your teaching",
    searchable:
      "You can search your students' names and emails, your tracks, curriculum content and live session titles.",
    peopleNote: "Students are matched by name or email.",
    placeholder: "Search students, tracks, curriculum…",
  },
  mentor: {
    groups: [
      { value: "people", label: "My students" },
      { value: "sessions", label: "Live sessions" },
    ],
    label: "Search your students and live sessions",
    intro: "Find your students and live sessions.",
    startTitle: "Search your mentoring",
    searchable:
      "You can search your students' names, emails and cohorts, and live session titles.",
    peopleNote: "Students are matched by name, email or cohort.",
    placeholder: "Search students, sessions…",
  },
  student: {
    groups: [
      { value: "curriculum", label: "Curriculum" },
      { value: "assignments", label: "Assignments" },
      { value: "sessions", label: "Live sessions" },
    ],
    label: "Search your lessons, assignments and live sessions",
    intro: "Find modules, lessons, resources, assignments and live sessions.",
    startTitle: "Search your learning",
    searchable:
      "You can search the modules, lessons, resources and assignments on your track, and live session titles.",
    peopleNote: "",
    placeholder: "Search lessons, assignments, sessions…",
  },
  "platform-admin": {
    groups: [
      { value: "academies", label: "Academies" },
      { value: "requests", label: "Onboarding requests" },
    ],
    label: "Search academies and onboarding requests",
    intro: "Find academies and onboarding requests.",
    startTitle: "Search the platform",
    searchable:
      "You can search academy names, their admins' names and emails, and the applicants on onboarding requests.",
    peopleNote: "",
    placeholder: "Search academies, requests…",
  },
};

export type SearchResultKind =
  | "student"
  | "instructor"
  | "mentor"
  | "cohort"
  | "track"
  | "curriculum"
  | "module"
  | "lesson"
  | "assignment"
  | "resource"
  | "session"
  | "academy"
  | "application";

export type SearchResult = {
  id: string;
  kind: SearchResultKind;
  title: string;
  subtitle: string;
  href: string;
  /** People only. */
  image?: string | null;
  /** A short state worth seeing at a glance, e.g. "Suspended" or "Draft". */
  status?: string;
  score: number;
};

/** People are searched by the API; this many come back per search. */
export const peopleLimit = 50;
/** The shortest query that searches. */
export const minQueryLength = 2;
/** Live sessions are searched this many days either side of today. */
export const sessionWindowDays = 90;

// ---- Matching --------------------------------------------------------------------

/** Lower case without accents, so "Adé" matches "ade". */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function queryTokens(query: string) {
  return normalize(query).split(/\s+/).filter(Boolean);
}

/**
 * How well `title` (or, more weakly, `extra`) matches every word of the query;
 * 0 when some word is missing. A whole title beats its start, which beats the
 * start of a word, which beats a match inside a word.
 */
export function scoreMatch(query: string, title: string, extra: string[] = []) {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return 0;
  const name = normalize(title);
  const rest = normalize(extra.join(" "));
  if (!tokens.every((token) => name.includes(token) || rest.includes(token))) {
    return 0;
  }

  const phrase = tokens.join(" ");
  if (name === phrase) return 100;
  if (name.startsWith(phrase)) return 80;
  const words = name.split(/[^\p{L}\p{N}]+/u);
  if (tokens.every((token) => words.some((word) => word.startsWith(token)))) {
    return 60;
  }
  if (tokens.every((token) => name.includes(token))) return 40;
  return 20;
}

/** Splits `text` into parts, marking the ones that match a query word. */
export function highlightParts(text: string, query: string) {
  const tokens = queryTokens(query);
  const lower = normalize(text);
  // Normalizing can change the length of a string with accents, so only
  // highlight when it didn't.
  if (tokens.length === 0 || lower.length !== text.length) {
    return [{ text, match: false }];
  }

  const marked = new Array<boolean>(text.length).fill(false);
  for (const token of tokens) {
    let from = lower.indexOf(token);
    while (from !== -1) {
      marked.fill(true, from, from + token.length);
      from = lower.indexOf(token, from + token.length);
    }
  }

  const parts: { text: string; match: boolean }[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const last = parts[parts.length - 1];
    if (last && last.match === marked[i]) last.text += text[i];
    else parts.push({ text: text[i], match: marked[i] });
  }
  return parts;
}

function ranked(results: SearchResult[]) {
  return results
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}

// ---- Turning records into results ---------------------------------------------------

const roleKinds = {
  STUDENT: { kind: "student", href: "/admin/students", label: "Student" },
  INSTRUCTOR: {
    kind: "instructor",
    href: "/admin/instructors",
    label: "Instructor",
  },
  MENTOR: { kind: "mentor", href: "/admin/mentors", label: "Mentor" },
} as const;

export const kindLabels: Record<SearchResultKind, string> = {
  student: "Student",
  instructor: "Instructor",
  mentor: "Mentor",
  cohort: "Cohort",
  track: "Track",
  curriculum: "Curriculum",
  module: "Module",
  lesson: "Lesson",
  assignment: "Assignment",
  resource: "Resource",
  session: "Live session",
  academy: "Academy",
  application: "Onboarding request",
};

/** Admins have no profile page, so only students, instructors and mentors show. */
export function personResults(users: AdminUser[], query: string) {
  return ranked(
    users.flatMap((user): SearchResult[] => {
      const role = roleKinds[user.role as keyof typeof roleKinds];
      if (!role) return [];
      const status =
        user.status === "SUSPENDED"
          ? "Suspended"
          : user.onboardingStatus === "INVITED"
            ? "Invited"
            : undefined;
      return [
        {
          id: user.id,
          kind: role.kind,
          title: user.name,
          subtitle: [role.label, user.description || user.email].join(" · "),
          href: `${role.href}/${user.id}`,
          image: user.image,
          status,
          // The API found them by name or email, so they all match; the
          // name decides the order.
          score: Math.max(
            scoreMatch(query, user.name, [
              user.displayName ?? "",
              user.description ?? "",
            ]),
            10,
          ),
        },
      ];
    }),
  );
}

const cohortStatusLabels: Record<Cohort["status"], string> = {
  ONGOING: "Ongoing",
  COMPLETED: "Completed",
  TERMINATED: "Terminated",
};

export function cohortResults(cohorts: Cohort[], query: string) {
  return ranked(
    cohorts.map((cohort) => ({
      id: cohort.id,
      kind: "cohort",
      title: cohortLabel(cohort.name),
      subtitle: [cohort.year, cohortStatusLabels[cohort.status]]
        .filter(Boolean)
        .join(" · "),
      href: `/admin/cohorts/${cohort.id}`,
      score: scoreMatch(query, cohort.name, [cohort.year]),
    })),
  );
}

export function trackResults(tracks: Track[], query: string) {
  return ranked(
    tracks.map((track) => ({
      id: track.id,
      kind: "track",
      title: track.name,
      subtitle: track.description || "Track",
      href: `/admin/tracks/${track.id}`,
      status: track.status === "SUSPENDED" ? "Suspended" : undefined,
      score: scoreMatch(query, track.name),
    })),
  );
}

/* An instructor's students, from every track and cohort they teach. A student on two of them shows once. */
export function studentResults(students: InstructorStudent[], query: string) {
  const byUser = new Map(students.map((student) => [student.user.id, student]));
  return ranked(
    Array.from(byUser.values()).map(({ user }) => ({
      id: user.id,
      kind: "student" as const,
      title: user.name,
      subtitle: `Student · ${user.email}`,
      href: `/instructor/students/${user.id}`,
      status:
        user.status === "SUSPENDED"
          ? "Suspended"
          : user.onboardingStatus === "INVITED"
            ? "Invited"
            : undefined,
      score: scoreMatch(query, user.name, [user.email]),
    })),
  );
}

/* A mentor's students, from their active mentorships. */
export function menteeResults(mentees: MyMentee[], query: string) {
  return ranked(
    mentees.map(({ student: { user, cohort } }) => ({
      id: user.id,
      kind: "student" as const,
      title: user.name,
      subtitle: `Student · ${cohort.name} · ${user.email}`,
      href: `/mentor/students/${user.id}`,
      image: user.image,
      score: scoreMatch(query, user.name, [user.email, cohort.name]),
    })),
  );
}

/* An instructor's tracks. They're assigned per track and cohort, so each pairing is its own result. */
export function instructorTrackResults(assignments: InstructorTrack[], query: string) {
  return ranked(
    assignments.map((assignment) => {
      const cohort = assignment.cohort ? cohortLabel(assignment.cohort.name) : "";
      return {
        id: assignment.id,
        kind: "track" as const,
        title: assignment.track.name,
        subtitle: cohort || assignment.track.description || "Track",
        href: `/instructor/my-tracks/${assignment.id}`,
        status: assignment.track.status === "SUSPENDED" ? "Suspended" : undefined,
        score: scoreMatch(query, assignment.track.name, [cohort]),
      };
    }),
  );
}

/** A curriculum and everything in it: modules, lessons, assignments and resources. */
export function curriculumResults(
  curriculum: CurriculumRecord,
  modules: CurriculumModule[] | undefined,
  trackName: string | undefined,
  query: string,
  scope: SearchScope = "admin",
) {
  const base = `/${scope}/curriculum/${curriculum.id}`;
  const draft = (status: string | undefined) =>
    status === "DRAFT" ? "Draft" : undefined;
  const results: SearchResult[] = [
    {
      id: curriculum.id,
      kind: "curriculum",
      title: curriculum.title,
      subtitle: [trackName, curriculum.cohort?.name].filter(Boolean).join(" · ") ||
        "Curriculum",
      href: base,
      status: draft(curriculum.publishStatus),
      score: scoreMatch(query, curriculum.title),
    },
  ];

  (modules ?? []).forEach((module, index) => {
    const where = `Module ${index + 1} · ${curriculum.title}`;
    const moduleHref = `${base}/modules/${module.id}`;
    results.push({
      id: module.id,
      kind: "module",
      title: module.title,
      subtitle: where,
      href: moduleHref,
      status: draft(module.status),
      score: scoreMatch(query, module.title),
    });
    module.lessons.forEach((lesson) => {
      results.push({
        id: lesson.id,
        kind: "lesson",
        title: lesson.title,
        subtitle: `${module.title} · ${curriculum.title}`,
        href: moduleHref,
        score: scoreMatch(query, lesson.title),
      });
    });
    module.assignments.forEach((assignment) => {
      results.push({
        id: assignment.id,
        kind: "assignment",
        title: assignment.title,
        subtitle: where,
        href: `${base}?${new URLSearchParams({ tab: "assignments", assignment: assignment.id })}`,
        status: draft(assignment.status),
        score: scoreMatch(query, assignment.title),
      });
    });
    const resources = [
      ...module.resources,
      ...module.lessons.flatMap((lesson) => lesson.resources),
    ];
    resources.forEach((resource) => {
      results.push({
        id: resource.id,
        kind: "resource",
        title: resource.title || resource.name,
        subtitle: where,
        href: `${base}?${new URLSearchParams({ tab: "resources", resource: resource.id })}`,
        status: draft(resource.status),
        score: scoreMatch(query, resource.title || resource.name, [resource.name]),
      });
    });
  });

  return results;
}

const sessionDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatSessionDate(session: LiveSession) {
  const [year, month, day] = session.date.split("-").map(Number);
  return `${sessionDate.format(new Date(Date.UTC(year, month - 1, day)))} · ${session.startTime}`;
}

/**
 * One result per session, or per repeating series: its next occurrence, or
 * its latest one once they're all over, so a weekly class doesn't fill the list.
 */
export function sessionResults(
  sessions: LiveSession[],
  query: string,
  now: number,
  scope: SearchScope = "admin",
) {
  const series = new Map<string, LiveSession[]>();
  for (const session of sessions) {
    const key = session.seriesId ?? session.id;
    series.set(key, [...(series.get(key) ?? []), session]);
  }

  return ranked(
    Array.from(series.values()).map((occurrences) => {
      const sorted = [...occurrences].sort((a, b) =>
        a.startsAt.localeCompare(b.startsAt),
      );
      const session =
        sorted.find((item) => Date.parse(item.endsAt) >= now) ??
        sorted[sorted.length - 1];
      const more = sorted.length - 1;
      return {
        id: session.id,
        kind: "session" as const,
        title: session.title,
        subtitle: [
          formatSessionDate(session),
          session.hostName,
          more > 0 && `${more} more in series`,
        ]
          .filter(Boolean)
          .join(" · "),
        href:
          scope === "student"
            ? `/student/live/${session.id}`
            : `/${scope}/live-sessions?session=${session.id}`,
        status:
          session.status === "live"
            ? "Live"
            : session.status === "completed"
              ? "Ended"
              : undefined,
        score: scoreMatch(query, session.title, [
          session.trackName,
          session.hostName,
        ]),
      };
    }),
  );
}

/* A student's own curriculum: modules and lessons (locked ones by title only), and the resources on what's open. */
export function studentCurriculumResults(topics: CurriculumTopic[], query: string) {
  const results: SearchResult[] = [];
  topics.forEach((topic, index) => {
    const where = `Module ${index + 1}`;
    const locked = (item: Parameters<typeof isUnlocked>[0]) =>
      isUnlocked(item) ? undefined : "Locked";
    results.push({
      id: topic.id,
      kind: "module",
      title: topic.title,
      subtitle: where,
      href: moduleHref(topic.id),
      status: locked(topic),
      score: scoreMatch(query, topic.title),
    });
    topic.lessons.forEach((lesson) => {
      results.push({
        id: lesson.id,
        kind: "lesson",
        title: lesson.title,
        subtitle: `${where} · ${topic.title}`,
        href: lessonHref(lesson.id),
        status: locked(lesson),
        score: scoreMatch(query, lesson.title),
      });
    });
    if (!isUnlocked(topic)) return;
    const resources = [
      ...(topic.resources ?? []).map((resource) => ({ resource, lesson: null })),
      ...topic.lessons
        .filter(isUnlocked)
        .flatMap((lesson) =>
          (lesson.resources ?? []).map((resource) => ({ resource, lesson })),
        ),
    ];
    resources.forEach(({ resource, lesson }) => {
      const title = resource.title || resource.fileName || "Resource";
      results.push({
        id: resource.id,
        kind: "resource",
        title,
        subtitle: lesson ? `${topic.title} · ${lesson.title}` : `${where} · ${topic.title}`,
        href: lesson ? lessonHref(lesson.id) : moduleHref(topic.id),
        score: scoreMatch(query, title, [resource.fileName ?? ""]),
      });
    });
  });
  return ranked(results);
}

/* The assignments on a student's open modules and lessons, linked to their own pages. */
export function studentAssignmentResults(topics: CurriculumTopic[], query: string) {
  return ranked(
    topics.flatMap((topic) =>
      topicAssignments(topic).map(({ assignment, lesson }) => ({
        id: assignment.id,
        kind: "assignment" as const,
        title: assignment.title,
        subtitle: lesson ? `${topic.title} · ${lesson.title}` : topic.title,
        href: assignmentHref(assignment.id),
        score: scoreMatch(query, assignment.title),
      })),
    ),
  );
}

/* Academies, matched by name or by their super admin. Each opens on the academies page. */
export function academyResults(academies: Academy[], query: string) {
  return ranked(
    academies.map((academy) => {
      const users = academy.counts.users;
      return {
        id: academy.id,
        kind: "academy" as const,
        title: academy.name,
        subtitle: [academy.admin?.email, `${users} ${users === 1 ? "user" : "users"}`]
          .filter(Boolean)
          .join(" · "),
        href: `/platform-admin/academies?${new URLSearchParams({ academy: academy.id })}`,
        status:
          academy.status === "SUSPENDED"
            ? "Suspended"
            : isAwaitingSetup(academy)
              ? "Awaiting set-up"
              : undefined,
        score: scoreMatch(query, academy.name, [
          academy.slug,
          academy.admin?.name ?? "",
          academy.admin?.email ?? "",
        ]),
      };
    }),
  );
}

/* The same words the onboarding requests page uses for each state. */
const applicationStatusLabels: Record<ApplicationStatus, string> = {
  NEW: "New",
  INFO_REQUESTED: "Pending",
  APPROVED: "Approved",
  DECLINED: "Declined",
};

/* Applications to join, matched by academy name or by the applicant. Each opens on the onboarding requests page. */
export function applicationResults(applications: OrganizationApplication[], query: string) {
  return ranked(
    applications.map((application) => ({
      id: application.id,
      kind: "application" as const,
      title: application.academyName,
      subtitle: `${application.fullName} · ${application.email}`,
      href: `/platform-admin/onboarding-requests?${new URLSearchParams({ request: application.id })}`,
      status: applicationStatusLabels[application.status],
      score: scoreMatch(query, application.academyName, [
        application.fullName,
        application.email,
      ]),
    })),
  );
}

// ---- Loading ---------------------------------------------------------------------

function sessionWindow(today = new Date()) {
  const day = (offset: number) =>
    new Date(
      Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate() + offset,
      ),
    ).toISOString();
  return { from: day(-sessionWindowDays), to: day(sessionWindowDays + 1) };
}

/* The bare records. The curriculum screens' list also counts students and finds instructors, which search doesn't need. */
const curriculumListQuery = (scope: SearchScope) => ({
  queryKey: ["search", "curriculums", scope] as const,
  queryFn: async () =>
    (await api.get<Envelope<CurriculumRecord[]>>(`/${scope}/curriculums`)).data,
  staleTime: 5 * 60_000,
});

export type SearchState = {
  /** The debounced query the results are for. */
  query: string;
  results: Record<SearchGroup, SearchResult[]>;
  loading: Record<SearchGroup, boolean>;
  failed: Record<SearchGroup, boolean>;
  /** How many people the API found, which can be more than it sent. */
  peopleTotal: number;
  retry: () => void;
};

/**
 * Admin search. People are searched by the API; everything else has no search
 * endpoint, so it's loaded once (when `enabled`) and filtered here.
 */
export function useAdminSearch(
  rawQuery: string,
  { enabled = true, debounce = 250 }: { enabled?: boolean; debounce?: number } = {},
): SearchState {
  const query = useDebounced(rawQuery.trim(), debounce);
  const active = query.length >= minQueryLength;
  const [range] = React.useState(sessionWindow);

  const people = useQuery({
    ...adminQueries.users({ search: query, limit: peopleLimit }),
    enabled: enabled && active,
  });
  const cohorts = useQuery({ ...adminQueries.cohorts(), enabled });
  const tracks = useQuery({ ...adminQueries.tracks(), enabled });
  const curriculums = useQuery({ ...curriculumListQuery("admin"), enabled });
  const sessions = useQuery({ ...liveSessionQueries.list(range), enabled });
  const modules = useQueries({
    queries: (curriculums.data ?? []).map((curriculum) => ({
      ...curriculumApis.admin.queries.modules(curriculum.id),
      enabled,
    })),
  });

  const now = useCurrentMinute() ?? 0;
  const trackNames = new Map(tracks.data?.map((track) => [track.id, track.name]));

  const results: Record<SearchGroup, SearchResult[]> = {
    people: active && people.data ? personResults(people.data.items, query) : [],
    cohorts: active ? cohortResults(cohorts.data ?? [], query) : [],
    tracks: active ? trackResults(tracks.data ?? [], query) : [],
    curriculum: active
      ? ranked(
          (curriculums.data ?? []).flatMap((curriculum, index) =>
            curriculumResults(
              curriculum,
              modules[index]?.data,
              trackNames.get(curriculum.trackId),
              query,
            ),
          ),
        )
      : [],
    sessions: active ? sessionResults(sessions.data ?? [], query, now) : [],
    assignments: [],
    academies: [],
    requests: [],
  };

  const waiting = active && enabled;
  return {
    query: active ? query : "",
    results,
    loading: {
      people: waiting && (people.isPending || rawQuery.trim() !== query),
      cohorts: waiting && cohorts.isPending,
      tracks: waiting && tracks.isPending,
      curriculum:
        waiting &&
        (curriculums.isPending || modules.some((module) => module.isPending)),
      sessions: waiting && sessions.isPending,
      assignments: false,
      academies: false,
      requests: false,
    },
    failed: {
      people: people.isError,
      cohorts: cohorts.isError,
      tracks: tracks.isError,
      curriculum: curriculums.isError || modules.some((module) => module.isError),
      sessions: sessions.isError,
      assignments: false,
      academies: false,
      requests: false,
    },
    peopleTotal: people.data?.total ?? 0,
    retry: () => {
      for (const failed of [people, cohorts, tracks, curriculums, sessions, ...modules]) {
        if (failed.isError) void failed.refetch();
      }
    },
  };
}

/* Instructor search: only their own tracks, the students on them, their curricula and the live sessions they can see. Nothing here has a search endpoint, so it's all loaded once (when `enabled`) and filtered here. */
export function useInstructorSearch(
  rawQuery: string,
  { enabled = true, debounce = 250 }: { enabled?: boolean; debounce?: number } = {},
): SearchState {
  const query = useDebounced(rawQuery.trim(), debounce);
  const active = query.length >= minQueryLength;
  const [range] = React.useState(sessionWindow);

  const assignments = useQuery({ ...instructorQueries.myTracks(), enabled });
  const students = useQueries({
    queries: (assignments.data ?? []).map(({ trackId, cohortId }) => ({
      ...instructorQueries.students({ trackId, cohortId }),
      enabled,
    })),
  });
  const curriculums = useQuery({ ...curriculumListQuery("instructor"), enabled });
  const sessions = useQuery({ ...liveSessionQueries.list(range), enabled });
  const modules = useQueries({
    queries: (curriculums.data ?? []).map((curriculum) => ({
      ...curriculumApis.instructor.queries.modules(curriculum.id),
      enabled,
    })),
  });

  const now = useCurrentMinute() ?? 0;
  const trackNames = new Map(
    assignments.data?.map((assignment) => [assignment.trackId, assignment.track.name]),
  );

  const results: Record<SearchGroup, SearchResult[]> = {
    people: active
      ? studentResults(students.flatMap((list) => list.data ?? []), query)
      : [],
    cohorts: [],
    tracks: active ? instructorTrackResults(assignments.data ?? [], query) : [],
    curriculum: active
      ? ranked(
          (curriculums.data ?? []).flatMap((curriculum, index) =>
            curriculumResults(
              curriculum,
              modules[index]?.data,
              trackNames.get(curriculum.trackId),
              query,
              "instructor",
            ),
          ),
        )
      : [],
    sessions: active
      ? sessionResults(sessions.data ?? [], query, now, "instructor")
      : [],
    assignments: [],
    academies: [],
    requests: [],
  };

  const waiting = active && enabled;
  return {
    query: active ? query : "",
    results,
    loading: {
      people:
        waiting &&
        (assignments.isPending || students.some((list) => list.isPending)),
      cohorts: false,
      tracks: waiting && assignments.isPending,
      curriculum:
        waiting &&
        (curriculums.isPending || modules.some((module) => module.isPending)),
      sessions: waiting && sessions.isPending,
      assignments: false,
      academies: false,
      requests: false,
    },
    failed: {
      people: assignments.isError || students.some((list) => list.isError),
      cohorts: false,
      tracks: assignments.isError,
      curriculum: curriculums.isError || modules.some((module) => module.isError),
      sessions: sessions.isError,
      assignments: false,
      academies: false,
      requests: false,
    },
    /* Every student is loaded, so there's never more than shown. */
    peopleTotal: 0,
    retry: () => {
      for (const failed of [assignments, curriculums, sessions, ...students, ...modules]) {
        if (failed.isError) void failed.refetch();
      }
    },
  };
}

/* Student search: the curriculum and assignments on every track they're on, from the content My Learning loads, and the live sessions they can see. */
export function useStudentSearch(
  rawQuery: string,
  { enabled = true, debounce = 250 }: { enabled?: boolean; debounce?: number } = {},
): SearchState {
  const query = useDebounced(rawQuery.trim(), debounce);
  const active = query.length >= minQueryLength;
  const [range] = React.useState(sessionWindow);

  const progress = useQuery({ ...studentQueries.progress(), enabled });
  const contents = useQueries({
    queries: (progress.data ?? []).map((enrollment) => ({
      ...lessonQueries.content(enrollment.enrollmentId),
      enabled,
    })),
  });
  const sessions = useQuery({ ...liveSessionQueries.list(range), enabled });

  const now = useCurrentMinute() ?? 0;
  const topics = contents.flatMap((content) => flattenTopics(content.data));
  const contentPending =
    progress.isPending || contents.some((content) => content.isPending);
  const contentFailed =
    progress.isError || contents.some((content) => content.isError);

  const waiting = active && enabled;
  return {
    query: active ? query : "",
    results: {
      people: [],
      cohorts: [],
      tracks: [],
      curriculum: active ? studentCurriculumResults(topics, query) : [],
      assignments: active ? studentAssignmentResults(topics, query) : [],
      sessions: active
        ? sessionResults(sessions.data ?? [], query, now, "student")
        : [],
      academies: [],
      requests: [],
    },
    loading: {
      people: false,
      cohorts: false,
      tracks: false,
      curriculum: waiting && contentPending,
      assignments: waiting && contentPending,
      sessions: waiting && sessions.isPending,
      academies: false,
      requests: false,
    },
    failed: {
      people: false,
      cohorts: false,
      tracks: false,
      curriculum: contentFailed,
      assignments: contentFailed,
      sessions: sessions.isError,
      academies: false,
      requests: false,
    },
    peopleTotal: 0,
    retry: () => {
      for (const failed of [progress, sessions, ...contents]) {
        if (failed.isError) void failed.refetch();
      }
    },
  };
}

/* Platform admin search: every academy and every application. Neither has a search endpoint, so both are loaded once (when `enabled`) and filtered here, from the same lists the pages load. */
export function usePlatformSearch(
  rawQuery: string,
  { enabled = true, debounce = 250 }: { enabled?: boolean; debounce?: number } = {},
): SearchState {
  const query = useDebounced(rawQuery.trim(), debounce);
  const active = query.length >= minQueryLength;

  const academies = useQuery({ ...platformQueries.academies(), enabled });
  const applications = useQuery({ ...platformQueries.applications(), enabled });

  const waiting = active && enabled;
  return {
    query: active ? query : "",
    results: {
      people: [],
      cohorts: [],
      tracks: [],
      curriculum: [],
      assignments: [],
      sessions: [],
      academies: active ? academyResults(academies.data ?? [], query) : [],
      requests: active ? applicationResults(applications.data ?? [], query) : [],
    },
    loading: {
      people: false,
      cohorts: false,
      tracks: false,
      curriculum: false,
      assignments: false,
      sessions: false,
      academies: waiting && academies.isPending,
      requests: waiting && applications.isPending,
    },
    failed: {
      people: false,
      cohorts: false,
      tracks: false,
      curriculum: false,
      assignments: false,
      sessions: false,
      academies: academies.isError,
      requests: applications.isError,
    },
    peopleTotal: 0,
    retry: () => {
      for (const failed of [academies, applications]) {
        if (failed.isError) void failed.refetch();
      }
    },
  };
}

/* Mentor search: their own students and the live sessions they can see. Neither has a search endpoint, so both lists load once (when `enabled`) and are filtered here. */
export function useMentorSearch(
  rawQuery: string,
  { enabled = true, debounce = 250 }: { enabled?: boolean; debounce?: number } = {},
): SearchState {
  const query = useDebounced(rawQuery.trim(), debounce);
  const active = query.length >= minQueryLength;
  const [range] = React.useState(sessionWindow);

  const mentees = useQuery({ ...myMenteesQuery(), enabled });
  const sessions = useQuery({ ...liveSessionQueries.list(range), enabled });
  const now = useCurrentMinute() ?? 0;

  const waiting = active && enabled;
  return {
    query: active ? query : "",
    results: {
      people: active ? menteeResults(mentees.data ?? [], query) : [],
      cohorts: [],
      tracks: [],
      curriculum: [],
      assignments: [],
      sessions: active
        ? sessionResults(sessions.data ?? [], query, now, "mentor")
        : [],
      academies: [],
      requests: [],
    },
    loading: {
      people: waiting && mentees.isPending,
      cohorts: false,
      tracks: false,
      curriculum: false,
      assignments: false,
      sessions: waiting && sessions.isPending,
      academies: false,
      requests: false,
    },
    failed: {
      people: mentees.isError,
      cohorts: false,
      tracks: false,
      curriculum: false,
      assignments: false,
      sessions: sessions.isError,
      academies: false,
      requests: false,
    },
    peopleTotal: 0,
    retry: () => {
      for (const failed of [mentees, sessions]) {
        if (failed.isError) void failed.refetch();
      }
    },
  };
}

const scopeSearches = {
  admin: useAdminSearch,
  instructor: useInstructorSearch,
  mentor: useMentorSearch,
  student: useStudentSearch,
  "platform-admin": usePlatformSearch,
} satisfies Record<SearchScope, typeof useAdminSearch>;

/* The search for one area. `scope` must stay the same for the component's life, which it does: each area renders its own. */
export function useScopedSearch(
  scope: SearchScope,
  rawQuery: string,
  options?: { enabled?: boolean; debounce?: number },
) {
  return scopeSearches[scope](rawQuery, options);
}

// ---- Recent searches ---------------------------------------------------------------

/* Kept apart per area, so an instructor's searches never show up for an admin on a shared device. */
const recentKey = (scope: SearchScope) => `rise.${scope}.recent-searches`;
const recentLimit = 5;

function parseRecent(raw: string): string[] {
  try {
    const saved = JSON.parse(raw);
    return Array.isArray(saved) ? saved.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

const recentChanged = "rise:recent-searches";

function subscribeRecent(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(recentChanged, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(recentChanged, onChange);
  };
}

function recentSnapshot(scope: SearchScope) {
  try {
    return localStorage.getItem(recentKey(scope)) ?? "[]";
  } catch {
    return "[]";
  }
}

/** The last few searches on this device, newest first. */
export function useRecentSearches(scope: SearchScope = "admin") {
  const saved = React.useSyncExternalStore(
    subscribeRecent,
    () => recentSnapshot(scope),
    () => "[]",
  );
  const recent = React.useMemo(() => parseRecent(saved), [saved]);
  const readRecent = React.useCallback(
    () => parseRecent(recentSnapshot(scope)),
    [scope],
  );

  const save = React.useCallback(
    (next: string[]) => {
      try {
        localStorage.setItem(recentKey(scope), JSON.stringify(next));
      } catch {
        // Private mode or a full store; the list just isn't kept.
      }
      window.dispatchEvent(new Event(recentChanged));
    },
    [scope],
  );

  return {
    recent,
    add: React.useCallback(
      (query: string) => {
        const trimmed = query.trim();
        if (trimmed.length < minQueryLength) return;
        const rest = readRecent().filter(
          (item) => normalize(item) !== normalize(trimmed),
        );
        save([trimmed, ...rest].slice(0, recentLimit));
      },
      [readRecent, save],
    ),
    remove: React.useCallback(
      (query: string) => save(readRecent().filter((item) => item !== query)),
      [readRecent, save],
    ),
    clear: React.useCallback(() => save([]), [save]),
  };
}

export function searchHref(
  query: string,
  group?: SearchGroup,
  scope: SearchScope = "admin",
) {
  const params = new URLSearchParams({ q: query.trim() });
  if (group) params.set("tab", group);
  return `/${scope}/search?${params}`;
}
