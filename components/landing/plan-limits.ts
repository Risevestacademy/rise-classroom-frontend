/**
 * What each paid tier holds, shared by the pricing cards and the plan
 * comparison so the numbers can't drift apart. Custom has no fixed limits.
 */

/**
 * `liveHours` is hours of live classes a month; `recordingDays` is how long a
 * class recording is kept. Both are bounded by what LiveKit and Egress cost.
 */
export const PLAN_LIMITS = {
  starter: { students: 10, cohorts: 1, tracks: 1, liveHours: 4, recordingDays: 7 },
  plus: { students: 100, cohorts: 5, tracks: 10, liveHours: 20, recordingDays: 90 },
} as const;

/** Teaching staff per plan; mentors are unlimited on Plus. */
export const PLAN_TEAM = {
  starter: { instructors: 1, mentors: "1" },
  plus: { instructors: 5, mentors: "Unlimited" },
} as const;

/** Where Custom starts, in students. */
export const CUSTOM_FROM_STUDENTS = 500;

/** The longest a single live session can run, in hours, on every plan. */
export const MAX_SESSION_HOURS = 2;

/**
 * Plus's price, a month. The naira price is set on its own for local budgets (not
 * converted from dollars), so it stays a round figure.
 */
export const PLUS_PRICE = { usd: "$49", local: "₦45,000" };

/** What Custom starts from, set the same way. */
export const CUSTOM_PRICE = { usd: "$499", local: "₦500,000" };

/**
 * Each plan's card look: its pre-rendered gradient (scripts/landing-gradients.mjs),
 * the base colour shown while it loads, and whether text on it is light.
 */
export const PLAN_LOOK = {
  starter: { gradient: "plan-starter", base: "#e6e9ff", dark: false },
  plus: { gradient: "plan-plus", base: "#10164f", dark: true },
  custom: { gradient: "plan-custom", base: "#e4f2ee", dark: false },
} as const;
