import type { QueryClient } from "@tanstack/react-query";

import { pageSizes } from "@/components/ui/pagination";
import { curriculumApis } from "@/features/curriculum/api";
import { noCurriculumFilters } from "@/features/curriculum/types";
import { adminQueries } from "@/lib/admin";
import { cohortQueries } from "@/lib/cohorts";
import { liveSessionQueries } from "@/lib/live-sessions";
import { canSpareTheNetwork } from "@/lib/prefetch-network";
import type { Role } from "@/lib/auth";

type Prefetcher = (queryClient: QueryClient, cohortId: string | undefined) => Promise<unknown>;

/* The first page of a people table, as AdminPeopleTable asks for it. */
function peopleTable(role: Role): Prefetcher {
  return (queryClient, cohortId) =>
    Promise.all([
      queryClient.prefetchQuery(
        adminQueries.users({ role, cohortId, page: 1, limit: pageSizes[0] }),
      ),
      queryClient.prefetchQuery(
        adminQueries.userCount({ role, cohortId, onboardingStatus: "COMPLETED" }),
      ),
      queryClient.prefetchQuery(
        adminQueries.userCount({ role, cohortId, onboardingStatus: "INVITED" }),
      ),
      queryClient.prefetchQuery(adminQueries.tracks()),
    ]);
}

/**
 * What each sidebar page asks for first, matching the page's own queries. The
 * dashboard and profile pages load on the server, and Tracks needs every
 * student and the cohort's full people lists, so they're left to load when opened.
 */
const prefetchers: Record<string, Prefetcher> = {
  "/admin/students": peopleTable("STUDENT"),
  "/admin/instructors": peopleTable("INSTRUCTOR"),
  "/admin/mentors": (queryClient, cohortId) =>
    Promise.all([
      queryClient.prefetchQuery(
        adminQueries.users({ role: "MENTOR", cohortId, page: 1, limit: pageSizes[0] }),
      ),
      queryClient.prefetchQuery(adminQueries.userCount({ role: "MENTOR", cohortId })),
      queryClient.prefetchQuery(
        adminQueries.userCount({
          role: "MENTOR",
          cohortId,
          status: "ACTIVE",
          onboardingStatus: "COMPLETED",
        }),
      ),
      queryClient.prefetchQuery(adminQueries.tracks()),
    ]),
  "/admin/cohorts": (queryClient) =>
    queryClient.prefetchQuery(cohortQueries.summaries()),
  "/admin/curriculum": (queryClient, cohortId) =>
    queryClient.prefetchQuery(
      curriculumApis.admin.queries.list(noCurriculumFilters, cohortId),
    ),
  "/admin/live-sessions": (queryClient) =>
    queryClient.prefetchQuery(liveSessionQueries.list()),
  "/admin/announcements": (queryClient) =>
    queryClient.prefetchQuery(adminQueries.tracks("ACTIVE")),
};

/**
 * Starts loading a page's data when the admin shows they're heading there.
 * Anything already fresh in the cache isn't requested again.
 */
export function prefetchAdminPage(
  queryClient: QueryClient,
  href: string,
  cohortId: string | undefined,
) {
  const prefetch = prefetchers[href];
  if (!prefetch || !canSpareTheNetwork()) return;
  // A failed prefetch is retried by the page itself when it opens.
  prefetch(queryClient, cohortId).catch(() => {});
}
