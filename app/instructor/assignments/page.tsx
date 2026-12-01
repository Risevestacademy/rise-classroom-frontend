"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  ChevronRight,
  CircleCheck,
  ClipboardList,
  FileText,
  Link2,
  PenLine,
  Search,
  Upload,
  type LucideIcon,
} from "lucide-react";

import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SubmissionReviewDialog } from "@/features/curriculum/components/SubmissionReview";
import { useCurriculumScope } from "@/features/curriculum/scope";
import { submissionTypes, type CurriculumAssignment, type SubmissionType } from "@/features/curriculum/types";
import {
  isTabKey,
  submissionRows,
  tabConfig,
  tabKeys,
  type Row,
  type TabKey,
} from "@/lib/instructor-assignments";

const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const formatDateTime = (value: string | null) =>
  value ? dateTimeFormat.format(new Date(value)) : "—";

const submitAsIcons: Record<SubmissionType, LucideIcon> = {
  LINK: Link2,
  FILE_UPLOAD: Upload,
  TEXT: PenLine,
};

export default function InstructorAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = React.use(searchParams);
  const activeTab: TabKey = isTabKey(tab) ? tab : "review";
  const setup = tabConfig[activeTab];
  const router = useRouter();
  const { api } = useCurriculumScope();
  const [search, setSearch] = React.useState("");
  const [reviewing, setReviewing] = React.useState<Row["review"] | null>(null);

  /* Every published assignment in the curricula the instructor teaches. */
  const curricula = useQuery(api.queries.list());
  const assignmentQueries = useQueries({
    queries: (curricula.data ?? []).map((curriculum) => api.queries.assignments(curriculum.id)),
  });
  const published = new Map<string, { item: CurriculumAssignment; trackName: string }>();
  assignmentQueries.forEach((query, index) => {
    const trackName = curricula.data?.[index]?.track.name ?? "";
    for (const item of query.data ?? []) {
      if (item.assignment.status === "PUBLISHED") {
        published.set(item.assignment.id, { item, trackName });
      }
    }
  });
  const assignmentList = [...published.values()];

  /* Each one's submissions, shared with the curriculum pages' cache. */
  const submissionQueries = useQueries({
    queries: assignmentList.map(({ item }) => api.queries.submissions(item.assignment.id)),
  });
  const groups = assignmentList.map((entry, index) => ({
    ...entry,
    submissions: submissionQueries[index]?.data ?? [],
  }));

  const isPending =
    curricula.isPending ||
    assignmentQueries.some((q) => q.isPending) ||
    submissionQueries.some((q) => q.isPending);
  const error =
    curricula.error ??
    assignmentQueries.find((q) => q.error)?.error ??
    submissionQueries.find((q) => q.error)?.error;

  /* Shown on the To review tab from any tab. */
  const toReview = submissionRows(groups, "review").length;
  const wanted = search.trim().toLowerCase();
  const rows = submissionRows(groups, activeTab).filter(
    (row) => !wanted || `${row.title} ${row.student} ${row.context}`.toLowerCase().includes(wanted),
  );
  const noAssignmentsAtAll = !isPending && assignmentList.length === 0;

  return (
    <>
      <InstructorNavbar
        breadcrumb={["Teaching", { label: "Assignments", href: "/instructor/assignments" }]}
      />
      <main className="flex min-w-0 flex-1 flex-col gap-5 p-4 sm:p-6 lg:p-8">
        <div>
          <h1 className="text-2xl font-bold text-neutral-800">Assignments</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Your students’ work across every track you teach
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            value={activeTab}
            onValueChange={(value) =>
              router.replace(`/instructor/assignments?tab=${value}`, { scroll: false })
            }
          >
            <TabsList className="flex-wrap gap-2 bg-transparent p-0 group-data-horizontal/tabs:h-auto">
              {tabKeys.map((key) => (
                <TabsTrigger
                  key={key}
                  value={key}
                  className="group/tab h-9 flex-none gap-2 rounded-full bg-white px-4 font-normal text-neutral-700 shadow-xs data-active:bg-brand-primary data-active:text-white data-active:shadow-none"
                >
                  {tabConfig[key].label}
                  {key === "review" && toReview > 0 && (
                    <span className="rounded-full bg-surface-warning-badge px-1.5 text-xs font-medium text-text-warning group-data-active/tab:bg-white/20 group-data-active/tab:text-white">
                      {toReview}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <label className="flex h-9 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 text-neutral-400 sm:w-64">
            <Search className="h-4 w-4 shrink-0" />
            <input
              type="search"
              aria-label="Search assignments and students"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search assignments or students"
              className="w-full bg-transparent text-sm text-neutral-800 placeholder:text-neutral-400 focus:outline-none"
            />
          </label>
        </div>

        {error ? (
          <div className="rounded-2xl bg-neutral-100 px-6 py-16 text-center text-sm text-neutral-500">
            We couldn&apos;t load your students&apos; work. {error.message}
          </div>
        ) : !isPending && rows.length === 0 ? (
          <div className="rounded-2xl bg-neutral-100 px-6">
            {wanted ? (
              <EmptyState
                icon={Search}
                tone="brand"
                title="No matches"
                description={`Nothing in ${setup.label} matches “${search.trim()}”.`}
              />
            ) : noAssignmentsAtAll ? (
              <EmptyState
                icon={ClipboardList}
                tone="brand"
                title="No assignments yet"
                description="Publish an assignment in one of your curricula, and your students’ work will show up here."
              />
            ) : (
              <EmptyState icon={CircleCheck} tone="success" {...setup.empty} />
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="text-xs text-neutral-500">
              {isPending ? (
                <Skeleton className="h-4 w-40" />
              ) : (
                `${rows.length} submission${rows.length === 1 ? "" : "s"} ${setup.countLabel}`
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-180 text-left text-sm">
                <thead className="bg-neutral-100 text-xs text-neutral-500">
                  <tr>
                    <th className="rounded-l-xl px-6 py-4 font-normal">Assignment</th>
                    <th className="px-4 py-4 font-normal">Student</th>
                    <th className="px-4 py-4 font-normal">Submit as</th>
                    <th className="px-4 py-4 font-normal">{setup.column}</th>
                    <th className="px-4 py-4 font-normal">Status</th>
                    <th className="w-12 rounded-r-xl px-4 py-4">
                      <span className="sr-only">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {isPending
                    ? Array.from({ length: 3 }).map((_, index) => (
                        <tr key={index} className="border-b border-neutral-200">
                          <td className="px-6 py-4">
                            <Skeleton className="h-4 w-44" />
                            <Skeleton className="mt-2 h-3 w-24" />
                          </td>
                          <td className="px-4 py-4">
                            <Skeleton className="h-4 w-28" />
                          </td>
                          <td className="px-4 py-4">
                            <Skeleton className="h-4 w-16" />
                          </td>
                          <td className="px-4 py-4">
                            <Skeleton className="h-4 w-28" />
                          </td>
                          <td className="px-4 py-4">
                            <Skeleton className="h-6 w-24 rounded-full" />
                          </td>
                          <td />
                        </tr>
                      ))
                    : rows.map((row) => (
                        <AssignmentRow
                          key={row.key}
                          row={row}
                          tab={activeTab}
                          onReview={() => setReviewing(row.review)}
                        />
                      ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {reviewing && (
          <SubmissionReviewDialog
            assignment={reviewing.assignment}
            moduleLabel={reviewing.moduleLabel}
            submissionId={reviewing.submissionId}
            onClose={() => setReviewing(null)}
          />
        )}
      </main>
    </>
  );
}

function AssignmentRow({
  row,
  tab,
  onReview,
}: {
  row: Row;
  tab: TabKey;
  onReview: () => void;
}) {
  const SubmitIcon = submitAsIcons[row.submitAs];
  const shows = tabConfig[tab].shows;

  return (
    <tr className="relative border-b border-neutral-200 has-[button:hover]:bg-neutral-50">
      <td className="px-6 py-4">
        {/* The button stretches over the whole row, so any cell opens it. */}
        <button
          type="button"
          onClick={onReview}
          className="text-left font-medium text-neutral-800 after:absolute after:inset-0"
        >
          {row.title}
        </button>
        <p className="mt-0.5 text-xs text-neutral-500">{row.context}</p>
      </td>
      <td className="px-4 py-4 text-neutral-800">{row.student}</td>
      <td className="px-4 py-4">
        <span className="flex items-center gap-1.5 text-neutral-600">
          <SubmitIcon className="h-4 w-4" />
          {submissionTypes[row.submitAs]}
        </span>
      </td>
      <td className="px-4 py-4 text-neutral-600">
        {shows === "grade" ? (
          row.grade !== null ? (
            <span className="font-medium text-neutral-800">{row.grade}</span>
          ) : (
            <span className="text-neutral-400">—</span>
          )
        ) : (
          formatDateTime(row[shows])
        )}
      </td>
      <td className="px-4 py-4">
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge variant="light" status={row.badge.status}>
            <FileText />
            {row.badge.label}
          </Badge>
          {row.isLate && (tab === "review" || tab === "reviewed") && (
            <Badge variant="light" status="warning">
              Late
            </Badge>
          )}
        </span>
      </td>
      <td className="px-4 py-4 text-neutral-500">
        <ChevronRight aria-hidden className="h-4 w-4" />
      </td>
    </tr>
  );
}
