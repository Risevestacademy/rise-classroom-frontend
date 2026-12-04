/**
 * What each paid tier holds, shared by the pricing cards and the plan
 * comparison so the numbers can't drift apart. Custom has no fixed limits.
 */

/** Plus allows 8 live hours a day; a month is counted as 30 days. */
const PLUS_LIVE_HOURS_A_DAY = 8;

export const PLAN_LIMITS = {
  starter: { students: 10, cohorts: 1, tracks: 1, liveHours: 4 },
  plus: { students: 100, cohorts: 3, tracks: 10, liveHours: PLUS_LIVE_HOURS_A_DAY * 30 },
} as const;

export { PLUS_LIVE_HOURS_A_DAY };

/** The longest a single live session can run, in hours, on every plan. */
export const MAX_SESSION_HOURS = 2;

/** Plus's price, in dollars and as charged in naira. */
export const PLUS_PRICE = { usd: "$20", local: "₦27,140" };
