import { describe, expect, it } from "vitest";

import {
  analyticsNumber,
  analyticsRows,
  analyticsRowNumber,
  analyticsValue,
} from "@/lib/report-analytics";

describe("report analytics response readers", () => {
  it("reads summary metrics from a nested API response", () => {
    const response = {
      data: {
        summary: { averageScore: "81.5" },
        scoreDistribution: [{ range: "80–89%", count: 12 }],
      },
    };

    expect(analyticsNumber(response, "averageScore")).toBe(81.5);
    expect(analyticsRows(response, "scoreDistribution")).toEqual([
      { range: "80–89%", count: 12 },
    ]);
  });

  it("reads values from rows and ignores invalid numeric values", () => {
    const [row] = analyticsRows(
      { attendanceTrend: [{ date: "2026-12-01", rate: "92" }] },
      "attendanceTrend",
    );

    expect(analyticsValue(row, "date")).toBe("2026-12-01");
    expect(analyticsRowNumber(row, "rate")).toBe(92);
    expect(analyticsRowNumber(row, "rate", "missing")).toBe(92);
    expect(analyticsNumber({ summary: { rate: "unknown" } }, "rate")).toBeNull();
  });
});
