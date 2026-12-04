"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { DemoRouter } from "@/components/landing/showcase/demo/DemoRouter";
import { mockRoutesFor } from "@/components/landing/showcase/demo/fixtures";
import { installMockFetch, setMockRoutes } from "@/components/landing/showcase/demo/mock-fetch";
import { type DemoRole, EDGE_MESSAGE, isDemoRole, ROLE_MESSAGE } from "@/components/landing/showcase/demo/protocol";
import { ROLE_DEMOS } from "@/components/landing/showcase/demo/roles";

installMockFetch();

function initialRole(): DemoRole {
  const role = new URLSearchParams(window.location.search).get("role");
  return isDemoRole(role) ? role : "admin";
}

/** The app as one role sees it, signed in and running on demo data. */
export default function ShowcaseDemo() {
  const [role, setRole] = React.useState(initialRole);

  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; role?: unknown } | null;
      if (data?.type === ROLE_MESSAGE && isDemoRole(data.role)) setRole(data.role);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useContainedScroll();

  // A fresh app per role, as if a different person signed in.
  return <RoleApp key={role} role={role} />;
}

/**
 * Wheel scrolling inside the device stays inside it: when nothing under the
 * mouse can scroll any further, the page behind isn't scrolled instead.
 * Touch is left alone so a phone can still scroll past the device. Keeping
 * on scrolling against the end tells the page, which explains how to leave.
 */
function useContainedScroll() {
  React.useEffect(() => {
    const root = document.documentElement;
    root.style.overscrollBehavior = "none";
    let pushed = 0;
    let since = 0;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      for (let el = event.target as Element | null; el; el = el.parentElement) {
        if (canScroll(el, event.deltaX, event.deltaY)) {
          pushed = 0;
          return;
        }
      }
      event.preventDefault();
      // A burst of scrolling against the end, not a stray tick.
      const now = performance.now();
      if (now - since > 700) pushed = 0;
      since = now;
      pushed += Math.abs(event.deltaY) + Math.abs(event.deltaX);
      if (pushed > 240) {
        pushed = 0;
        window.parent.postMessage({ type: EDGE_MESSAGE }, window.location.origin);
      }
    };
    document.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      root.style.overscrollBehavior = "";
      document.removeEventListener("wheel", onWheel);
    };
  }, []);
}

function canScroll(el: Element, dx: number, dy: number) {
  const root = el === document.scrollingElement;
  const style = getComputedStyle(el);
  const scrolls = (overflow: string) => root || /auto|scroll|overlay/.test(overflow);
  if (dy && scrolls(style.overflowY) && el.scrollHeight > el.clientHeight + 1) {
    if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
  }
  if (dx && scrolls(style.overflowX) && el.scrollWidth > el.clientWidth + 1) {
    if (dx < 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1) return true;
  }
  return false;
}

function RoleApp({ role }: { role: DemoRole }) {
  const demo = ROLE_DEMOS[role];
  const [path, setPath] = React.useState(demo.home);
  const [blocked, setBlocked] = React.useState(0);

  const [client] = React.useState(() => {
    setMockRoutes(mockRoutesFor(role));
    return new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnWindowFocus: false } },
    });
  });

  const isDemoPath = React.useCallback((next: string) => next in demo.pages, [demo]);
  const onBlocked = React.useCallback(() => setBlocked((count) => count + 1), []);

  // Each role starts on its home page with a clean query string.
  React.useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  // Pages read their query from a promise; an already-settled one renders without suspending.
  const query = useSearchParams().toString();
  const search = React.useMemo(() => settled(Object.fromEntries(new URLSearchParams(query))), [query]);
  const Shell = demo.Shell;

  return (
    <QueryClientProvider client={client}>
      <DemoRouter path={path} isDemoPath={isDemoPath} onNavigate={setPath} onBlocked={onBlocked}>
        <DemoSidebarStyles pages={Object.keys(demo.pages)} />
        <Shell>{demo.pages[path]?.(search)}</Shell>
      </DemoRouter>
      {blocked > 0 && <BlockedToast key={blocked} />}
    </QueryClientProvider>
  );
}

function settled<T>(value: T) {
  return Object.assign(Promise.resolve(value), { status: "fulfilled", value });
}

/**
 * The demo covers a few pages per role; the sidebar's other links fade back
 * so it's clear where to look, and a click on one explains why nothing opens.
 */
function DemoSidebarStyles({ pages }: { pages: string[] }) {
  const open = pages.map((page) => `:not([href="${page}"])`).join("");
  const css = `
    :is(aside, nav) a[href^="/"]${open} { opacity: .38; filter: grayscale(1); cursor: not-allowed; }
    :is(aside, nav) a[href^="/"]${open} * { cursor: not-allowed; }
  `;
  return <style>{css}</style>;
}

function BlockedToast() {
  const [visible, setVisible] = React.useState(true);
  React.useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 z-[200] -translate-x-1/2 rounded-full bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg"
    >
      This page opens once you&apos;re signed in. Try the highlighted pages.
    </div>
  );
}
