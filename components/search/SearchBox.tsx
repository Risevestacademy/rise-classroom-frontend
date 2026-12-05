"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { ArrowRight01, Search01, Time04 } from "@/assets/icons";
import {
  Highlighted,
  SearchResultIcon,
  SearchStatus,
} from "@/components/search/SearchResultRow";
import { SearchField } from "@/components/ui/search-field";
import {
  minQueryLength,
  searchScopes,
  searchHref,
  useScopedSearch,
  useRecentSearches,
  type SearchResult,
  type SearchScope,
} from "@/lib/search";
import { cn } from "@/lib/utils";

/** Results per group in the dropdown; the search page has the rest. */
const perGroup = 3;

type Option =
  | { type: "result"; id: string; href: string; result: SearchResult; group: string }
  | { type: "recent"; id: string; href: string; query: string }
  | { type: "all"; id: string; href: string };

/** True while typing somewhere else, so "/" types a slash there. */
function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/**
 * The top bar's search. Typing shows the best few matches of each kind;
 * Enter (or "See all results") opens the search page. "/" or Ctrl/⌘ K
 * focuses it from anywhere. On the search page it edits that page's query.
 * `scope` picks whose data it searches and which area its links open in.
 */
export function SearchBox({ scope = "admin" }: { scope?: SearchScope }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const onSearchPage = pathname === `/${scope}/search`;
  const pageQuery = onSearchPage ? (params.get("q") ?? "") : "";

  const [value, setValue] = React.useState(pageQuery);
  const [open, setOpen] = React.useState(false);
  // Nothing loads until the box is first used.
  const [armed, setArmed] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listId = React.useId();
  const { recent, add } = useRecentSearches(scope);

  // Follows the page's query, e.g. after a recent search on the page is picked.
  const [syncedQuery, setSyncedQuery] = React.useState(pageQuery);
  if (onSearchPage && pageQuery !== syncedQuery) {
    setSyncedQuery(pageQuery);
    setValue(pageQuery);
  }

  const search = useScopedSearch(scope, value, {
    enabled: armed && !onSearchPage,
  });

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const shortcut =
        (event.key === "k" && (event.metaKey || event.ctrlKey)) ||
        (event.key === "/" && !isTyping(event.target));
      if (!shortcut) return;
      event.preventDefault();
      inputRef.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const trimmed = value.trim();
  const searching = trimmed.length >= minQueryLength;

  const options: Option[] = searching
    ? [
        ...searchScopes[scope].groups.flatMap(({ value: group, label }) =>
          search.results[group].slice(0, perGroup).map(
            (result): Option => ({
              type: "result",
              id: `${listId}-${result.kind}-${result.id}`,
              href: result.href,
              result,
              group: label,
            }),
          ),
        ),
        { type: "all", id: `${listId}-all`, href: searchHref(trimmed, undefined, scope) },
      ]
    : recent.map((query) => ({
        type: "recent",
        id: `${listId}-recent-${query}`,
        href: searchHref(query, undefined, scope),
        query,
      }));

  const loading = Object.values(search.loading).some(Boolean);
  const showPanel =
    open && !onSearchPage && (searching || options.length > 0);

  function updateValue(next: string) {
    setValue(next);
    setActiveIndex(-1);
    if (onSearchPage) {
      // Keeps the page's tab while the query changes, without a history entry per key.
      const query = new URLSearchParams(window.location.search);
      if (next.trim()) query.set("q", next);
      else query.delete("q");
      window.history.replaceState(null, "", `?${query}`);
    } else {
      setOpen(true);
    }
  }

  function go(option: Option | undefined) {
    if (option?.type === "recent") add(option.query);
    else if (trimmed) add(trimmed);
    const href = option?.href ?? (trimmed ? searchHref(trimmed, undefined, scope) : null);
    if (!href) return;
    setOpen(false);
    inputRef.current?.blur();
    router.push(href);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!showPanel || options.length === 0) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((index) =>
        index === -1 && step === -1
          ? options.length - 1
          : (index + step + options.length) % options.length,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (onSearchPage) {
        add(trimmed);
        return;
      }
      go(options[activeIndex]);
    } else if (event.key === "Escape" && !event.defaultPrevented) {
      // The first Escape clears the box (see SearchField); the next closes it.
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  return (
    <div
      className="relative hidden md:block"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <SearchField
        ref={inputRef}
        value={value}
        onValueChange={updateValue}
        onFocus={() => {
          setArmed(true);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        placeholder="Search"
        label={searchScopes[scope].label}
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          showPanel && activeIndex >= 0 ? options[activeIndex]?.id : undefined
        }
        autoComplete="off"
        className="h-10 w-50 lg:w-60"
        inputClassName="text-sm"
      />

      {showPanel && (
        <div className="absolute top-full right-0 z-50 mt-2 w-[min(420px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border-default bg-surface-default shadow-[0_12px_32px_rgb(17_24_25/0.12)]">
          <ul
            id={listId}
            role="listbox"
            aria-label={searching ? "Search results" : "Recent searches"}
            className="max-h-[min(480px,70vh)] overflow-y-auto p-2"
          >
            {!searching && (
              <li
                role="presentation"
                className="px-2 pt-1 pb-2 font-work text-xs font-medium text-text-muted"
              >
                Recent searches
              </li>
            )}

            {options.map((option, index) => {
              const active = index === activeIndex;
              const previous = options[index - 1];
              const header =
                option.type === "result" &&
                (previous?.type !== "result" || previous.group !== option.group)
                  ? option.group
                  : null;

              return (
                <React.Fragment key={option.id}>
                  {header && (
                    <li
                      role="presentation"
                      className={cn(
                        "px-2 pb-1 font-work text-xs font-medium text-text-muted",
                        index === 0 ? "pt-1" : "mt-1 border-t border-border-default pt-3",
                      )}
                    >
                      {header}
                    </li>
                  )}
                  <li
                    id={option.id}
                    role="option"
                    aria-selected={active}
                    // Keeps focus in the box so the panel stays open until the click lands.
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => go(option)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2",
                      active && "bg-surface-subtle",
                      option.type === "all" && "mt-1",
                    )}
                  >
                    {option.type === "result" && (
                      <>
                        <SearchResultIcon result={option.result} size={32} />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-work text-sm font-medium text-text-primary">
                            <Highlighted text={option.result.title} query={search.query} />
                          </span>
                          <span className="truncate font-work text-xs text-text-secondary">
                            {option.result.subtitle}
                          </span>
                        </span>
                        <SearchStatus status={option.result.status} />
                      </>
                    )}
                    {option.type === "recent" && (
                      <>
                        <Time04 className="size-4 shrink-0 text-icon-secondary" />
                        <span className="min-w-0 flex-1 truncate font-work text-sm text-text-primary">
                          {option.query}
                        </span>
                      </>
                    )}
                    {option.type === "all" && (
                      <>
                        <Search01 className="size-4 shrink-0 text-icon-brand" />
                        <span className="min-w-0 flex-1 truncate font-work text-sm font-medium text-brand-primary">
                          See all results for “{trimmed}”
                        </span>
                        <ArrowRight01 className="size-4 shrink-0 text-icon-brand" />
                      </>
                    )}
                  </li>
                </React.Fragment>
              );
            })}
          </ul>

          {searching && (loading || options.length === 1) && (
            <p
              role="status"
              className="border-t border-border-default px-4 py-3 font-work text-xs text-text-secondary"
            >
              {loading
                ? "Searching…"
                : `Nothing matches “${trimmed}” yet. Try another word, or open the search page.`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Below `md` the box is hidden, so the bar shows a button to the search page. */
export function SearchButton({ scope = "admin" }: { scope?: SearchScope }) {
  return (
    <Link
      href={`/${scope}/search`}
      aria-label="Search"
      className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-icon-primary hover:bg-neutral-200 md:hidden"
    >
      <Search01 className="size-5" />
    </Link>
  );
}

/* The search as a top bar shows it: the box from `md` up, a button to the search page below that. */
export function TopNavSearch({ scope }: { scope: SearchScope }) {
  return (
    <>
      {/* Reads the URL, so it waits for the page to render on the client. */}
      <React.Suspense
        fallback={
          <div className="hidden md:block">
            <SearchField
              value=""
              onValueChange={() => {}}
              placeholder="Search"
              className="h-10 w-50 lg:w-60"
              inputClassName="text-sm"
            />
          </div>
        }
      >
        <SearchBox scope={scope} />
      </React.Suspense>
      <SearchButton scope={scope} />
    </>
  );
}
