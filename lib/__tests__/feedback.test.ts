import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { submitFeedback, type FeedbackRecord } from "@/lib/feedback";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const record: FeedbackRecord = {
  id: "fb-1",
  userId: "user-1",
  organizationId: null,
  type: "REPORT_PROBLEM",
  category: "Bug",
  description: "Page is blank",
  overallExperience: null,
  attachmentUrl: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "/api/backend");
  fetchMock = vi.fn().mockResolvedValue(
    jsonResponse({ success: true, data: record }, 201),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function sent() {
  const [url, init] = fetchMock.mock.calls[0];
  return { url: String(url), init: init as RequestInit };
}

describe("submitFeedback", () => {
  it("posts a problem report as JSON and returns the record", async () => {
    const result = await submitFeedback({
      kind: "problem",
      topic: "Bug",
      message: "Page is blank",
    });

    const { url, init } = sent();
    expect(url).toContain("/api/backend/feedback");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      type: "REPORT_PROBLEM",
      category: "Bug",
      description: "Page is blank",
    });
    expect(result).toEqual(record);
  });

  it("sends a suggestion's message as tellUsMore", async () => {
    await submitFeedback({
      kind: "improvement",
      topic: "Feature request",
      message: "Keyboard shortcuts",
    });

    expect(JSON.parse(String(sent().init.body))).toEqual({
      type: "SUGGEST_IMPROVEMENT",
      category: "Feature request",
      tellUsMore: "Keyboard shortcuts",
    });
  });

  it.each([
    ["problem", "Lesson or resource issue", "Lesson or Resource issue"],
    ["problem", "Assignment issue", "Assignment Issue"],
    ["problem", "Access issue", "Access Issue"],
    ["improvement", "User experience", "User Experience"],
    ["improvement", "Learning experience", "Learning Experience"],
    ["experience", "Learning experience", "Learning experience"],
  ] as const)(
    "sends the %s topic %j as the API's category %j",
    async (kind, topic, category) => {
      await submitFeedback({ kind, topic, message: "Details", rating: 4 });
      expect(JSON.parse(String(sent().init.body)).category).toBe(category);
    },
  );

  it("sends the experience rating as its level with the comment as whatWentWell", async () => {
    await submitFeedback({
      kind: "experience",
      topic: "Mentorship",
      message: "Great mentors",
      rating: 5,
    });

    expect(JSON.parse(String(sent().init.body))).toEqual({
      type: "SHARE_EXPERIENCE",
      category: "Mentorship",
      overallExperience: "EXCELLENT",
      whatWentWell: "Great mentors",
    });
  });

  it("leaves out an empty experience comment and a missing topic", async () => {
    await submitFeedback({
      kind: "experience",
      topic: null,
      message: "",
      rating: 1,
    });

    expect(JSON.parse(String(sent().init.body))).toEqual({
      type: "SHARE_EXPERIENCE",
      overallExperience: "VERY_POOR",
    });
  });

  it("refuses an experience without a rating", async () => {
    await expect(
      submitFeedback({ kind: "experience", topic: null, message: "" }),
    ).rejects.toThrow("Pick a rating");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends multipart with the screenshot when one is attached", async () => {
    const image = new File(["png"], "screen.png", { type: "image/png" });

    await submitFeedback({
      kind: "problem",
      topic: "Access issue",
      message: "Locked out",
      image,
    });

    const { init } = sent();
    const body = init.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(new Headers(init.headers).has("content-type")).toBe(false);
    expect(body.get("type")).toBe("REPORT_PROBLEM");
    expect(body.get("category")).toBe("Access Issue");
    expect(body.get("description")).toBe("Locked out");
    expect((body.get("screenshot") as File).name).toBe("screen.png");
  });

  it("surfaces the API's validation message", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { success: false, message: "Screenshot must be JPEG or PNG" },
        400,
      ),
    );

    const error = await submitFeedback({
      kind: "problem",
      topic: "Bug",
      message: "Page is blank",
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe("Screenshot must be JPEG or PNG");
  });
});
