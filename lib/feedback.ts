import { queryOptions } from "@tanstack/react-query";

import { api, type Envelope } from "@/lib/api";

/* The three forms under "Help & Feedback" in the account menu. */
export type FeedbackKind = "problem" | "improvement" | "experience";

export type FeedbackType =
  | "REPORT_PROBLEM"
  | "SUGGEST_IMPROVEMENT"
  | "SHARE_EXPERIENCE";

export type OverallExperience =
  | "VERY_POOR"
  | "POOR"
  | "OKAY"
  | "GOOD"
  | "EXCELLENT";

const feedbackTypes: Record<FeedbackKind, FeedbackType> = {
  problem: "REPORT_PROBLEM",
  improvement: "SUGGEST_IMPROVEMENT",
  experience: "SHARE_EXPERIENCE",
};

/* Topic chips for each form. The label is what users see; the category is the exact value the API accepts, which differs in capitalisation for some topics. */
export const feedbackTopics: Record<
  FeedbackKind,
  readonly { label: string; category: string }[]
> = {
  problem: [
    { label: "Bug", category: "Bug" },
    { label: "Lesson or resource issue", category: "Lesson or Resource issue" },
    { label: "Assignment issue", category: "Assignment Issue" },
    { label: "Access issue", category: "Access Issue" },
    { label: "Slow or not loading", category: "Slow or not loading" },
    { label: "Navigation issue", category: "Navigation issue" },
    { label: "Other", category: "Other" },
  ],
  improvement: [
    { label: "Feature request", category: "Feature request" },
    { label: "Existing feature", category: "Existing feature" },
    { label: "User experience", category: "User Experience" },
    { label: "Learning experience", category: "Learning Experience" },
    { label: "Other", category: "Other" },
  ],
  experience: [
    { label: "Learning experience", category: "Learning experience" },
    { label: "Assignment", category: "Assignment" },
    { label: "Platform usability", category: "Platform usability" },
    { label: "Mentorship", category: "Mentorship" },
    { label: "Community", category: "Community" },
    { label: "Other", category: "Other" },
  ],
};

export const experienceRatings = [
  { value: 1, level: "VERY_POOR", label: "Very poor", image: "/very-poor.png" },
  { value: 2, level: "POOR", label: "Poor", image: "/poor.png" },
  { value: 3, level: "OKAY", label: "Okay", image: "/okay.png" },
  { value: 4, level: "GOOD", label: "Good", image: "/good.png" },
  { value: 5, level: "EXCELLENT", label: "Excellent", image: "/excellent.png" },
] as const;

/* Screenshot formats and size the attachment field accepts. */
export const feedbackImageExtensions = [".jpg", ".jpeg", ".png"] as const;
export const feedbackImageMaxBytes = 10 * 1e6;

export type FeedbackInput = {
  kind: FeedbackKind;
  /* The label of the picked topic chip. */
  topic: string | null;
  message: string;
  /* 1 to 5, for the experience form only. */
  rating?: number;
  image?: File;
};

/* One submission as the API returns it. `description` holds the message whichever form it came from. */
export type FeedbackRecord = {
  id: string;
  userId: string;
  organizationId: string | null;
  type: FeedbackType;
  category: string | null;
  description: string;
  overallExperience: OverallExperience | null;
  attachmentUrl: string | null;
  createdAt: string;
  updatedAt: string;
  user?: { id: string; name: string; email: string; role: string };
  /* The sender's academy, on the platform admin's list; null for someone outside one. */
  organization?: { id: string; name: string; slug: string } | null;
};

/* The API names the message field differently for each form. */
const messageFields: Record<FeedbackKind, string> = {
  problem: "description",
  improvement: "tellUsMore",
  experience: "whatWentWell",
};

function toRequestFields({ kind, topic, message, rating }: FeedbackInput) {
  const fields: Record<string, string> = { type: feedbackTypes[kind] };

  const category = feedbackTopics[kind].find((option) => option.label === topic)
    ?.category;
  if (category) fields.category = category;

  /* The experience comment is optional, so an empty one is left out. */
  if (message) fields[messageFields[kind]] = message;

  if (kind === "experience") {
    const level = experienceRatings.find((option) => option.value === rating)
      ?.level;
    if (!level) throw new Error("Pick a rating before sending.");
    fields.overallExperience = level;
  }

  return fields;
}

/* Sent as JSON, or as multipart when a screenshot goes with it. */
export async function submitFeedback(input: FeedbackInput) {
  const fields = toRequestFields(input);

  let body: unknown = fields;
  if (input.image) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    form.append("screenshot", input.image);
    body = form;
  }

  const { data } = await api.post<Envelope<FeedbackRecord>>("/feedback", body);
  return data;
}

/* What each type is called on screen. */
export const feedbackTypeLabels: Record<FeedbackType, string> = {
  REPORT_PROBLEM: "Problem",
  SUGGEST_IMPROVEMENT: "Suggestion",
  SHARE_EXPERIENCE: "Experience",
};

export function experienceRating(level: OverallExperience | null) {
  return experienceRatings.find((option) => option.level === level) ?? null;
}

export type FeedbackPage = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  feedbacks: FeedbackRecord[];
};

export type FeedbackListParams = {
  type?: FeedbackType;
  page?: number;
  limit?: number;
};

/* Every organization's feedback, for the platform admin. */
export async function listFeedback({ type, page, limit }: FeedbackListParams = {}) {
  const { data } = await api.get<Envelope<FeedbackPage>>("/platform/feedback", {
    query: { type, page, limit },
  });
  return data;
}

/* What the signed-in user has sent, newest first. */
async function listMyFeedback({ type, page, limit }: FeedbackListParams = {}) {
  const { data } = await api.get<Envelope<FeedbackPage>>("/feedback", {
    query: { type, page, limit },
  });
  return data;
}

export const feedbackKeys = {
  all: ["feedback"] as const,
  list: (params: FeedbackListParams) => ["feedback", "list", params] as const,
  mine: (params: FeedbackListParams) => ["feedback", "mine", params] as const,
};

export const feedbackQueries = {
  list: (params: FeedbackListParams = {}) =>
    queryOptions({
      queryKey: feedbackKeys.list(params),
      queryFn: () => listFeedback(params),
    }),

  mine: (params: FeedbackListParams = {}) =>
    queryOptions({
      queryKey: feedbackKeys.mine(params),
      queryFn: () => listMyFeedback(params),
    }),

  /* A figure only needs the list's total, so one record is enough. */
  count: (type?: FeedbackType) => feedbackQueries.list({ type, limit: 1 }),
};

/* The figures on the feedback page: everything, then each type. */
export const feedbackCountTypes = [
  undefined,
  "REPORT_PROBLEM",
  "SUGGEST_IMPROVEMENT",
  "SHARE_EXPERIENCE",
] as const;

/* The smallest page size the table offers (`pageSizes[0]` in the pagination). Kept here so the server can prefetch the first page. */
export const feedbackFirstPage = { page: 1, limit: 10 } as const;
