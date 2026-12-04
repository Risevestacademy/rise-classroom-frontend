"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { Cancel01, Search01, Time04 } from "@/assets/icons";
import { CohortTabs } from "@/components/cohorts/CohortTabs";
import { SearchResultRow } from "@/components/search/SearchResultRow";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { Skeleton } from "@/components/ui/skeleton";
import {
  minQueryLength,
  peopleLimit,
  searchScopes,
  searchHref,
  sessionWindowDays,
  useScopedSearch,
  useRecentSearches,
  type SearchGroup,
  type SearchScope,
  type SearchState,
} from "@/lib/search";
import { useTabParam } from "@/lib/use-tab-param";

const allTab = { value: "all", label: "All" } as const;

/** Results per group on the All tab. */
const preview = 5;

/** Saved as a recent search once the query has stayed put this long. */
const settleMs = 1500;

/** Every search result in one area, grouped by kind, for the `?q=` in the URL. */
export function SearchScreen({
  scope = "admin",
  embedded = false,
}: {
  scope?: SearchScope;
  /* Inside a layout that already has the page's main element and padding, as the student area does. */
  embedded?: boolean;
}) {
  const { groups, intro, peopleNote, placeholder, searchable, startTitle } =
    searchScopes[scope];
  const Root = embedded ? "div" : "main";
  /* The note under the results is about live sessions, so an area that doesn't search them has none. */
  const searchesSessions = groups.some(({ value }) => value === "sessions");
  const tabs = [allTab, ...groups];
  const query = useSearchParams().get("q") ?? "";
  const [tab, setTab] = useTabParam(tabs);
  const search = useScopedSearch(scope, query);
  const { recent, add, remove, clear } = useRecentSearches(scope);

  React.useEffect(() => {
    if (!search.query) return;
    const timer = setTimeout(() => add(search.query), settleMs);
    return () => clearTimeout(timer);
  }, [search.query, add]);

  const trimmed = query.trim();
  const searching = trimmed.length >= minQueryLength;
  const loadingAny = Object.values(search.loading).some(Boolean);
  const total = groups.reduce(
    (sum, { value }) => sum + search.results[value].length,
    0,
  );

  function setQuery(next: string) {
    const params = new URLSearchParams(window.location.search);
    if (next.trim()) params.set("q", next);
    else params.delete("q");
    window.history.replaceState(null, "", `?${params}`);
  }

  const tabLabels = tabs.map((item) => {
    if (item.value === "all" || !searching) return item;
    const count = countLabel(search, item.value);
    return { ...item, label: count ? `${item.label} ${count}` : item.label };
  });

  return (
    <Root className={embedded ? "min-w-0" : "min-w-0 flex-1 px-4 pt-6 pb-8 sm:px-6 lg:px-8"}>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-text-primary">Search</h1>
        <p className="font-work text-sm text-text-secondary" aria-live="polite">
          {!searching
            ? intro
            : loadingAny
              ? `Searching for “${trimmed}”…`
              : `${total} ${total === 1 ? "result" : "results"} for “${trimmed}”`}
        </p>
      </div>

      {/* The top bar's box is hidden on small screens, so the page has its own. */}
      <SearchField
        value={query}
        onValueChange={setQuery}
        placeholder={placeholder}
        className="mt-4 bg-surface-default md:hidden"
        inputClassName="text-sm"
        autoFocus={!query}
      />

      {!searching ? (
        <StartState
          short={trimmed.length > 0}
          recent={recent}
          onRemove={remove}
          onClear={clear}
          scope={scope}
          title={startTitle}
        />
      ) : (
        <>
          <CohortTabs
            label="Filter results"
            tabs={tabLabels}
            value={tab}
            onChange={setTab}
            className="mt-6"
          />

          {!loadingAny && total === 0 && !hasFailure(search) ? (
            <NoResults query={trimmed} searchable={searchable} />
          ) : tab === "all" ? (
            <div className="mt-6 flex flex-col gap-4">
              {groups.map(({ value, label }) => (
                <GroupSection
                  key={value}
                  group={value}
                  label={label}
                  search={search}
                  limit={preview}
                  onSeeAll={() => setTab(value)}
                />
              ))}
            </div>
          ) : (
            <div className="mt-6">
              <GroupSection
                group={tab}
                label={tabs.find((item) => item.value === tab)!.label}
                search={search}
                showEmpty
              />
            </div>
          )}

          {searchesSessions && (
            <p className="mt-6 font-work text-xs text-text-muted">
              {peopleNote && `${peopleNote} `}Live sessions are searched{" "}
              {sessionWindowDays} days either side of today.
            </p>
          )}
        </>
      )}
    </Root>
  );
}

function hasFailure(search: SearchState) {
  return Object.values(search.failed).some(Boolean);
}

function countLabel(search: SearchState, group: SearchGroup) {
  if (search.loading[group]) return "";
  const count = search.results[group].length;
  if (group === "people" && search.peopleTotal > peopleLimit) {
    return `${peopleLimit}+`;
  }
  return count > 0 ? String(count) : "";
}

function GroupSection({
  group,
  label,
  search,
  limit,
  onSeeAll,
  showEmpty = false,
}: {
  group: SearchGroup;
  label: string;
  search: SearchState;
  limit?: number;
  onSeeAll?: () => void;
  showEmpty?: boolean;
}) {
  const results = search.results[group];
  const loading = search.loading[group];
  const failed = search.failed[group] && !loading;
  // The All tab only shows kinds that have something to show.
  if (!showEmpty && !loading && !failed && results.length === 0) return null;

  const shown = limit ? results.slice(0, limit) : results;
  const more = results.length - shown.length;

  return (
    <section
      aria-label={label}
      className="rounded-xl bg-surface-default p-2"
    >
      <div className="flex items-center justify-between gap-3 px-3 pt-2 pb-1">
        <h2 className="text-base font-semibold text-text-primary">
          {label}
          {!loading && results.length > 0 && (
            <span className="ml-2 font-work text-sm font-normal text-text-muted">
              {countLabel(search, group)}
            </span>
          )}
        </h2>
        {onSeeAll && more > 0 && (
          <button
            type="button"
            onClick={onSeeAll}
            className="cursor-pointer font-work text-sm font-medium text-brand-primary hover:underline"
          >
            See all {results.length}
          </button>
        )}
      </div>

      {loading ? (
        <ResultSkeleton />
      ) : failed ? (
        <div className="flex flex-wrap items-center gap-3 px-3 py-3">
          <p className="font-work text-sm text-text-error">
            Couldn’t load {label.toLowerCase()}.
          </p>
          <Button variant="secondary" size="sm" onClick={search.retry}>
            Try again
          </Button>
        </div>
      ) : results.length === 0 ? (
        <p className="px-3 py-3 font-work text-sm text-text-secondary">
          No {label.toLowerCase()} match “{search.query}”.
        </p>
      ) : (
        <ul>
          {shown.map((result) => (
            <li key={`${result.kind}-${result.id}`}>
              <SearchResultRow result={result} query={search.query} />
            </li>
          ))}
        </ul>
      )}

      {!loading && group === "people" && !limit && search.peopleTotal > peopleLimit && (
        <p className="px-3 pt-1 pb-2 font-work text-xs text-text-muted">
          Showing the first {peopleLimit} of {search.peopleTotal} people. Add
          more of a name or email to narrow it down.
        </p>
      )}
    </section>
  );
}

function ResultSkeleton() {
  return (
    <div className="flex flex-col" aria-hidden>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-3 py-3">
          <Skeleton className="size-10 rounded-lg" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className="h-3 w-32 max-w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function NoResults({ query, searchable }: { query: string; searchable: string }) {
  return (
    <div className="flex flex-col items-center px-4 pt-20 pb-16 text-center">
      <span className="flex size-20 items-center justify-center rounded-full bg-surface-brand text-icon-brand">
        <Search01 className="size-8" />
      </span>
      <p className="mt-4 text-xl font-semibold text-text-primary">
        No results for “{query}”
      </p>
      <p className="mt-1 max-w-[372px] font-work text-sm text-text-secondary">
        Check the spelling, or try a shorter word. {searchable}
      </p>
    </div>
  );
}

function StartState({
  short,
  recent,
  onRemove,
  onClear,
  scope,
  title,
}: {
  short: boolean;
  recent: string[];
  onRemove: (query: string) => void;
  onClear: () => void;
  scope: SearchScope;
  title: string;
}) {
  if (recent.length === 0 || short) {
    return (
      <div className="flex flex-col items-center px-4 pt-20 pb-16 text-center">
        <span className="flex size-20 items-center justify-center rounded-full bg-surface-brand text-icon-brand">
          <Search01 className="size-8" />
        </span>
        <p className="mt-4 text-xl font-semibold text-text-primary">
          {short ? "Keep typing" : title}
        </p>
        <p className="mt-1 max-w-[372px] font-work text-sm text-text-secondary">
          {short
            ? `Type at least ${minQueryLength} characters to search.`
            : "Use the search box at the top, or press / from any page."}
        </p>
      </div>
    );
  }

  return (
    <section
      aria-label="Recent searches"
      className="mt-6 max-w-xl rounded-xl bg-surface-default p-2"
    >
      <div className="flex items-center justify-between px-3 pt-2 pb-1">
        <h2 className="text-base font-semibold text-text-primary">
          Recent searches
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="cursor-pointer font-work text-sm font-medium text-brand-primary hover:underline"
        >
          Clear
        </button>
      </div>
      <ul>
        {recent.map((query) => (
          <li key={query} className="flex items-center gap-1">
            <Link
              href={searchHref(query, undefined, scope)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2.5 font-work text-sm text-text-primary hover:bg-surface-subtle"
            >
              <Time04 className="size-4 shrink-0 text-icon-secondary" />
              <span className="truncate">{query}</span>
            </Link>
            <button
              type="button"
              aria-label={`Remove “${query}” from recent searches`}
              onClick={() => onRemove(query)}
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-icon-secondary hover:bg-neutral-100 hover:text-text-primary"
            >
              <Cancel01 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
