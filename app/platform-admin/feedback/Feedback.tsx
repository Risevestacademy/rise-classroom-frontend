"use client";

import * as React from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { AllClearState } from "@/components/platform-admin/AllClearState";
import {
  ExperienceRating,
  FeedbackDetailsPanel,
  FeedbackTypeBadge,
} from "@/components/platform-admin/FeedbackDetailsPanel";
import { PlatformTopNav } from "@/components/platform-admin/PlatformTopNav";
import { StatCard } from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import { Pagination, pageSizes } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { shortDate } from "@/lib/calendar";
import {
  feedbackQueries,
  type FeedbackRecord,
  type FeedbackType,
} from "@/lib/feedback";
import { usePageParams } from "@/lib/use-page-params";
import { cn } from "@/lib/utils";

type TypeFilter = FeedbackType | "ALL";

const typeFilters: { value: TypeFilter; label: string }[] = [
  { value: "ALL", label: "All feedback" },
  { value: "REPORT_PROBLEM", label: "Problems" },
  { value: "SUGGEST_IMPROVEMENT", label: "Suggestions" },
  { value: "SHARE_EXPERIENCE", label: "Experiences" },
];

const stats: { type?: FeedbackType; title: string }[] = [
  { title: "Total feedback" },
  { type: "REPORT_PROBLEM", title: "Problems reported" },
  { type: "SUGGEST_IMPROVEMENT", title: "Suggestions" },
  { type: "SHARE_EXPERIENCE", title: "Experiences shared" },
];

/* The designs show "--" for a figure with nothing to count yet. */
const figure = (count: number) => count || "--";

const cellClass = "border-r border-neutral-200 px-3";

type PageState = ReturnType<typeof usePageParams>;

export function Feedback() {
  const pagination = usePageParams();
  const [type, setType] = React.useState<TypeFilter>("ALL");
  const { page, pageSize } = pagination;

  const listQuery = useQuery({
    ...feedbackQueries.list({
      type: type === "ALL" ? undefined : type,
      page,
      limit: pageSize,
    }),
    placeholderData: keepPreviousData,
  });

  return (
    <FeedbackView>
      <FeedbackStats />
      <FeedbackTable
        feedbacks={listQuery.data?.feedbacks ?? []}
        total={listQuery.data?.total ?? 0}
        totalPages={listQuery.data?.totalPages ?? 1}
        type={type}
        onTypeChange={(next) => {
          setType(next);
          pagination.setPage(1);
        }}
        pagination={pagination}
        isPending={listQuery.isPending}
        isFetching={listQuery.isPlaceholderData}
        isError={listQuery.isError}
        onRetry={() => listQuery.refetch()}
      />
    </FeedbackView>
  );
}

/* Rendered outside the page's Suspense boundary, so it can't read the
   URL's page; it shows the first page loading, like the academies page. */
const loadingPagination: PageState = {
  page: 1,
  setPage: () => {},
  pageSize: pageSizes[0],
  setPageSize: () => {},
};

export function FeedbackLoading() {
  return (
    <FeedbackView>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ title }) => (
          <StatCard key={title} title={title} value="--" loading />
        ))}
      </div>
      <FeedbackTable
        feedbacks={[]}
        total={0}
        totalPages={1}
        type="ALL"
        onTypeChange={() => {}}
        pagination={loadingPagination}
        isPending
        isFetching={false}
        isError={false}
        onRetry={() => {}}
      />
    </FeedbackView>
  );
}

function FeedbackView({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PlatformTopNav page="Feedback" href="/platform-admin/feedback" />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto flex w-full max-w-360 flex-col gap-6">
          <div>
            <h1 className="text-2xl leading-8 font-semibold text-text-primary">
              Feedback
            </h1>
            <p className="mt-1 font-work text-sm text-text-secondary">
              Problems, suggestions and experiences shared through Help &amp;
              Feedback.
            </p>
          </div>
          {children}
        </div>
      </main>
    </>
  );
}

function FeedbackStats() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map(({ title, type }) => (
        <FeedbackStat key={title} title={title} type={type} />
      ))}
    </div>
  );
}

function FeedbackStat({ title, type }: { title: string; type?: FeedbackType }) {
  const query = useQuery(feedbackQueries.count(type));
  return (
    <StatCard
      title={title}
      value={query.isError ? "—" : figure(query.data?.total ?? 0)}
      loading={query.isPending}
    />
  );
}

function FeedbackTable({
  feedbacks,
  total,
  totalPages,
  type,
  onTypeChange,
  pagination,
  isPending,
  isFetching,
  isError,
  onRetry,
}: {
  feedbacks: FeedbackRecord[];
  total: number;
  totalPages: number;
  type: TypeFilter;
  onTypeChange: (type: TypeFilter) => void;
  pagination: PageState;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const [viewingId, setViewingId] = React.useState<string | null>(null);
  const viewing = feedbacks.find((feedback) => feedback.id === viewingId) ?? null;
  const { page, setPage, pageSize, setPageSize } = pagination;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="font-work text-sm text-text-secondary">
          We couldn&apos;t load the feedback.
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          className="border-neutral-200 text-neutral-800"
        >
          Try again
        </Button>
      </div>
    );
  }
  if (!isPending && total === 0 && type === "ALL") {
    return (
      <AllClearState
        title="No feedback yet"
        description="When people report a problem, suggest an improvement or share their experience, it will show up here."
      />
    );
  }

  return (
    <>
      <section className="rounded-xl bg-surface-default p-4 shadow-[0_1px_3px_0_rgb(0_0_0/0.15)] sm:p-6">
        <div>
          <h2 className="text-xl font-semibold text-text-primary">Submissions</h2>
          {isPending ? (
            <Skeleton className="mt-1.5 h-4 w-24" />
          ) : (
            <p className="mt-1 font-work text-sm text-text-secondary">
              {total} {total === 1 ? "submission" : "submissions"}
            </p>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filter by type"
          className="mt-4 flex max-w-full gap-3 overflow-x-auto"
        >
          {typeFilters.map((filter) => {
            const active = filter.value === type;
            return (
              <button
                key={filter.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTypeChange(filter.value)}
                className={cn(
                  "h-10 shrink-0 cursor-pointer rounded-full px-4 font-work text-sm whitespace-nowrap transition-colors",
                  active
                    ? "bg-brand-primary-disabled/60 font-medium text-brand-primary"
                    : "bg-neutral-100 text-text-muted hover:text-text-primary",
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div
          aria-busy={isFetching}
          className={cn(
            "relative mt-4 overflow-x-auto transition-opacity",
            isFetching && "opacity-60",
          )}
        >
          <table className="w-full min-w-270 text-left">
            <thead className="bg-neutral-100 font-work text-sm text-text-primary">
              <tr className="h-11">
                <th className={`${cellClass} font-normal`}>Submitted by</th>
                <th className={`${cellClass} font-normal`}>Academy</th>
                <th className={`${cellClass} font-normal`}>Type</th>
                <th className={`${cellClass} font-normal`}>Topic</th>
                <th className={`${cellClass} font-normal`}>Feedback</th>
                <th className={`${cellClass} font-normal`}>Submitted on</th>
                <th className="w-24 px-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="font-work text-sm">
              {isPending ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index} className="h-[60px]">
                    {Array.from({ length: 7 }).map((_, cell) => (
                      <td key={cell} className="px-3">
                        <Skeleton className="h-4 w-full max-w-32" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : feedbacks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-text-muted">
                    No feedback of this type yet.
                  </td>
                </tr>
              ) : (
                feedbacks.map((feedback) => (
                  <FeedbackRow
                    key={feedback.id}
                    feedback={feedback}
                    onView={() => setViewingId(feedback.id)}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {total > 0 && (
        <Pagination
          page={Math.min(page, totalPages)}
          totalPages={totalPages}
          totalItems={total}
          pageSize={pageSize}
          disabled={isFetching}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      )}

      <FeedbackDetailsPanel
        feedback={viewing}
        onClose={() => setViewingId(null)}
      />
    </>
  );
}

function FeedbackRow({
  feedback,
  onView,
}: {
  feedback: FeedbackRecord;
  onView: () => void;
}) {
  const name = feedback.user?.name ?? "Unknown user";
  const isExperience = feedback.type === "SHARE_EXPERIENCE";

  return (
    <tr className="h-[60px]">
      <td className={cellClass}>
        <p className="text-base text-text-primary">{name}</p>
        {feedback.user?.email && (
          <p className="text-xs text-text-secondary">{feedback.user.email}</p>
        )}
      </td>
      <td className={`${cellClass} text-text-secondary`}>
        {feedback.organization?.name ?? "--"}
      </td>
      <td className={cellClass}>
        <FeedbackTypeBadge type={feedback.type} />
      </td>
      <td className={`${cellClass} text-text-secondary`}>
        {feedback.category ?? "--"}
      </td>
      <td className={`${cellClass} text-text-primary`}>
        {/* Every piece is a flex box with the same line height, so the rating's face and word sit level with the comment instead of riding on a text line. */}
        <div className="flex max-w-90 items-center gap-2 leading-5">
          {isExperience && (
            <span className="flex shrink-0 items-center font-medium">
              <ExperienceRating feedback={feedback} />
            </span>
          )}
          {feedback.description ? (
            isExperience ? (
              /* The sender's own words, quoted after their rating. A long one is cut inside the quotes. */
              <span className="flex min-w-0 items-center">
                “<span className="truncate">{feedback.description}</span>”
              </span>
            ) : (
              <span className="truncate">{feedback.description}</span>
            )
          ) : (
            !isExperience && "--"
          )}
        </div>
      </td>
      <td className={`${cellClass} text-text-secondary`}>
        {shortDate(new Date(feedback.createdAt))}
      </td>
      <td className="px-3">
        <Button
          variant="secondary"
          size="sm"
          onClick={onView}
          aria-label={`View feedback from ${name}`}
          className="border-neutral-200 text-neutral-800"
        >
          View
        </Button>
      </td>
    </tr>
  );
}