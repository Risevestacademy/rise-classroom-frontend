"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import {
  NavigationPromisesContext,
  PathnameContext,
  PathParamsContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime";

/**
 * Lets the real screens navigate inside the tablet. They read the path and
 * router from Next's contexts, so those are swapped for a demo path; links and
 * router calls to a page in the demo change it, anything else is held back.
 * The query string stays in the frame's real URL, which is where the app's
 * tab and pagination hooks already keep it.
 */
type DemoRouterProps = {
  path: string;
  /** Whether a path is one of the demo's pages. */
  isDemoPath: (path: string) => boolean;
  onNavigate: (path: string) => void;
  /** A click on a page that isn't in the demo. */
  onBlocked: () => void;
  children: React.ReactNode;
};

/** Resolved against the demo page, so `?tab=x` stays on it. */
function splitHref(href: string, from: string) {
  const url = new URL(href, window.location.origin + from);
  return { url, path: url.pathname, search: url.search };
}

export function DemoRouter({ path, isDemoPath, onNavigate, onBlocked, children }: DemoRouterProps) {
  const searchParams = useSearchParams();
  const root = React.useRef<HTMLDivElement>(null);

  const go = React.useCallback(
    (href: string) => {
      const { url, path: next, search } = splitHref(href, path);
      if (url.origin !== window.location.origin) return;
      if (next === path && !search) return;
      if (!isDemoPath(next)) {
        onBlocked();
        return;
      }
      window.history.replaceState(null, "", search || window.location.pathname);
      onNavigate(next);
      document.scrollingElement?.scrollTo({ top: 0 });
    },
    [path, isDemoPath, onNavigate, onBlocked],
  );

  const router = React.useMemo<AppRouterInstance>(
    () => ({
      back: () => {},
      forward: () => {},
      refresh: () => {},
      prefetch: () => {},
      push: go,
      replace: go,
      bfcacheId: "showcase",
    }),
    [go],
  );

  // Links navigate through Next's own router, not the context, so their clicks
  // are caught first. Marking the event handled makes next/link stand down.
  React.useEffect(() => {
    const element = root.current;
    if (!element) return;
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href") ?? "";
      if (href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      event.preventDefault();
      go(href);
    };
    element.addEventListener("click", onClick, true);
    return () => element.removeEventListener("click", onClick, true);
  }, [go]);

  return (
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value={path}>
        <PathParamsContext.Provider value={{}}>
          <SearchParamsContext.Provider value={searchParams as unknown as URLSearchParams}>
            <NavigationPromisesContext.Provider value={null}>
              <div ref={root} className="contents">
                {children}
              </div>
            </NavigationPromisesContext.Provider>
          </SearchParamsContext.Provider>
        </PathParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>
  );
}
