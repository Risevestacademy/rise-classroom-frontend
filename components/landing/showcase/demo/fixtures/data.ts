/**
 * One small academy the whole demo shares, so every role sees the same
 * cohort, tracks and people. Dates are relative to today, so the schedule
 * always looks current.
 */

const DAY = 24 * 60 * 60 * 1000;

/** An ISO instant `days` from now, at `hour`:`minute` Lagos time. */
export function at(days: number, hour = 9, minute = 0) {
  const date = new Date(Date.now() + days * DAY);
  date.setUTCHours(hour - 1, minute, 0, 0);
  return date.toISOString();
}

export const dateOnly = (days: number) => at(days).slice(0, 10);

export const ORG = { id: "demo-org", name: "Rise Academy", slug: "rise-academy" };

export const COHORTS = [
  { id: "cohort-2026", name: "Cohort 2026", year: "2026", status: "ONGOING", startDate: at(-62), endDate: at(118) },
  { id: "cohort-2025", name: "Cohort 2025", year: "2025", status: "COMPLETED", startDate: at(-420), endDate: at(-240) },
] as const;

export const COHORT = COHORTS[0];

export const TRACKS = [
  { id: "track-design", name: "Product Design", description: "Research, interface and interaction design." },
  { id: "track-frontend", name: "Frontend Engineering", description: "Building accessible, fast web interfaces." },
  { id: "track-data", name: "Data Analysis", description: "From spreadsheets to dashboards and insight." },
] as const;

export type TrackId = (typeof TRACKS)[number]["id"];

export const trackName = (id: string) => TRACKS.find((track) => track.id === id)?.name ?? "";

type Person = { id: string; first: string; last: string };

const person = (id: string, first: string, last: string): Person => ({ id, first, last });

export const ADMIN = person("demo-admin", "Amara", "Okafor");

export const INSTRUCTORS: (Person & { track: TrackId })[] = [
  { ...person("demo-instructor", "Grace", "Adeyemi"), track: "track-design" },
  { ...person("inst-2", "Daniel", "Mensah"), track: "track-frontend" },
  { ...person("inst-3", "Ifeoma", "Nwosu"), track: "track-data" },
];

export const MENTORS: (Person & { track: TrackId; title: string })[] = [
  { ...person("demo-mentor", "Tunde", "Bello"), track: "track-design", title: "Senior Product Designer" },
  { ...person("mentor-2", "Kemi", "Afolabi"), track: "track-frontend", title: "Staff Engineer" },
  { ...person("mentor-3", "Chidi", "Eze"), track: "track-data", title: "Analytics Lead" },
];

/** `progress` is the share of published lessons done, out of 24. */
export const STUDENTS: (Person & { track: TrackId; progress: number; invited?: boolean; mentor: string })[] = [
  { ...person("demo-student", "Seyi", "Wakil"), track: "track-design", progress: 68, mentor: "demo-mentor" },
  { ...person("stu-2", "Zainab", "Lawal"), track: "track-design", progress: 82, mentor: "demo-mentor" },
  { ...person("stu-3", "Emeka", "Obi"), track: "track-design", progress: 45, mentor: "demo-mentor" },
  { ...person("stu-4", "Fatima", "Sule"), track: "track-design", progress: 91, mentor: "demo-mentor" },
  { ...person("stu-5", "Tobi", "Ogunleye"), track: "track-design", progress: 30, mentor: "demo-mentor" },
  { ...person("stu-6", "Ada", "Nnamdi"), track: "track-frontend", progress: 74, mentor: "mentor-2" },
  { ...person("stu-7", "Kunle", "Adebayo"), track: "track-frontend", progress: 58, mentor: "mentor-2" },
  { ...person("stu-8", "Halima", "Yusuf"), track: "track-frontend", progress: 87, mentor: "mentor-2" },
  { ...person("stu-9", "Ebuka", "Okeke"), track: "track-frontend", progress: 39, mentor: "mentor-2" },
  { ...person("stu-10", "Ngozi", "Umeh"), track: "track-data", progress: 63, mentor: "mentor-3" },
  { ...person("stu-11", "Bayo", "Ajayi"), track: "track-data", progress: 79, mentor: "mentor-3" },
  { ...person("stu-12", "Amina", "Garba"), track: "track-data", progress: 52, mentor: "mentor-3" },
  { ...person("stu-13", "Ope", "Akinola"), track: "track-data", progress: 0, invited: true, mentor: "mentor-3" },
  { ...person("stu-14", "Chioma", "Ibe"), track: "track-frontend", progress: 0, invited: true, mentor: "mentor-2" },
];

export const fullName = (p: Person) => `${p.first} ${p.last}`;
export const email = (p: Person) => `${p.first}.${p.last}@riseacademy.demo`.toLowerCase();

export const TOTAL_LESSONS = 24;
export const lessonsDone = (progress: number) => Math.round((progress / 100) * TOTAL_LESSONS);

export const studentById = (id: string) => STUDENTS.find((student) => student.id === id);
