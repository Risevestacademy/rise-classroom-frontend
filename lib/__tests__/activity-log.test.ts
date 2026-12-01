import { describe, expect, it } from "vitest";

import {
  activityDayLabel,
  activityLogMock,
  groupActivityByDay,
} from "@/lib/activity-log";

const now = new Date(2026, 9, 18, 14, 0);

describe("activityDayLabel", () => {
  it("names today and yesterday, then the weekday", () => {
    expect(activityDayLabel(new Date(2026, 9, 18, 9, 0), now)).toBe("Today · Oct 18, 2026");
    expect(activityDayLabel(new Date(2026, 9, 17, 23, 0), now)).toBe("Yesterday · Oct 17, 2026");
    expect(activityDayLabel(new Date(2026, 9, 15, 8, 0), now)).toBe("Thursday · Oct 15, 2026");
  });
});

describe("groupActivityByDay", () => {
  it("groups by local day, newest first", () => {
    const days = groupActivityByDay(activityLogMock(now.getTime()), now);
    expect(days.map((day) => day.label)).toEqual([
      "Today · Oct 18, 2026",
      "Yesterday · Oct 17, 2026",
      "Friday · Oct 16, 2026",
    ]);
    const times = days.flatMap((day) => day.entries.map((entry) => new Date(entry.at).getTime()));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });
});
