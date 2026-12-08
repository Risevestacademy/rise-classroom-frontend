type AnalyticsObject = Record<string, unknown>;

function isObject(value: unknown): value is AnalyticsObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function analyticsObject(value: unknown): AnalyticsObject {
  if (!isObject(value)) return {};
  const nested = value.data;
  return isObject(nested) ? nested : value;
}

export function analyticsNumber(
  value: unknown,
  ...keys: string[]
): number | null {
  const data = analyticsObject(value);
  const summary = isObject(data.summary) ? data.summary : null;
  for (const source of summary ? [summary, data] : [data]) {
    for (const key of keys) {
      const candidate = source[key];
      if (typeof candidate === "number" && Number.isFinite(candidate)) {
        return candidate;
      }
      if (
        typeof candidate === "string" &&
        candidate.trim() !== "" &&
        Number.isFinite(Number(candidate))
      ) {
        return Number(candidate);
      }
    }
  }
  return null;
}

export function analyticsRows(
  value: unknown,
  ...keys: string[]
): AnalyticsObject[] {
  const data = analyticsObject(value);
  const summary = isObject(data.summary) ? data.summary : null;
  for (const source of summary ? [summary, data] : [data]) {
    const rows = keys.map((key) => source[key]).find(Array.isArray);
    if (Array.isArray(rows)) return rows.filter(isObject);
  }
  return [];
}

export function analyticsValue(
  row: AnalyticsObject,
  ...keys: string[]
): unknown {
  return keys.map((key) => row[key]).find((value) => value !== undefined);
}

export function analyticsRowNumber(
  row: AnalyticsObject,
  ...keys: string[]
): number | null {
  const value = analyticsValue(row, ...keys);
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (
    typeof value === "string" &&
    value.trim() !== "" &&
    Number.isFinite(Number(value))
  ) {
    return Number(value);
  }
  return null;
}

export function reportDateTime(date: string, endOfDay = false) {
  if (!date) return undefined;
  return new Date(
    `${date}T${endOfDay ? "23:59:59.999" : "00:00:00"}`,
  ).toISOString();
}

export function formatReportDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString("en", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}
