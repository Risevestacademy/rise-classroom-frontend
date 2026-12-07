import { Suspense } from "react";
import { HydrationBoundary } from "@tanstack/react-query";

import {
  feedbackCountTypes,
  feedbackFirstPage,
  feedbackQueries,
} from "@/lib/feedback";
import { dehydrateServerQueries, prefetch } from "@/lib/query.server";
import { Feedback, FeedbackLoading } from "./Feedback";

export default function PlatformAdminFeedbackPage() {
  return (
    <Suspense fallback={<FeedbackLoading />}>
      <LoadedFeedback />
    </Suspense>
  );
}

async function LoadedFeedback() {
  await Promise.all([
    prefetch(feedbackQueries.list(feedbackFirstPage)),
    ...feedbackCountTypes.map((type) => prefetch(feedbackQueries.count(type))),
  ]);

  return (
    <HydrationBoundary state={dehydrateServerQueries()}>
      <Feedback />
    </HydrationBoundary>
  );
}
