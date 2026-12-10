"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { DemoRouter } from "@/components/landing/showcase/demo/DemoRouter";
import { mockRoutesFor } from "@/components/landing/showcase/demo/fixtures";
import { installMockFetch, setMockRoutes } from "@/components/landing/showcase/demo/mock-fetch";
import { type DemoRole, EDGE_MESSAGE, isDemoRole, LEAVE_MESSAGE, ROLE_MESSAGE } from "@/components/landing/showcase/demo/protocol";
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
 * Touch is left alone so a phone can still scroll past the device.
 *
 * Pushing on against the end shows the page's hint; pushing hard (as if to
 * get out) hands the rest of that burst to the page, so it scrolls on.
 */
function useContainedScroll() {
  React.useEffect(() => {
    const root = document.documentElement;
    root.style.overscrollBehavior = "none";
    let pushed = 0;
    let hinted = false;
    let leaving = false;
    let since = 0;
    const post = (message: object) => window.parent.postMessage(message, window.location.origin);
    const pixels = (event: WheelEvent, delta: number) =>
      delta * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? window.innerHeight : 1);

    // Judged by whether anything actually moved: with display scaling a
    // scroller can stop a fraction of a pixel short of its end and still
    // look scrollable.
    const push = (event: WheelEvent, before: string, chain: Element[]) => {
      window.setTimeout(() => {
        if (scrolled(chain) !== before) {
          pushed = 0;
          hinted = false;
          return;
        }
        pushed += Math.abs(pixels(event, event.deltaY));
        if (!hinted && pushed > HINT_PUSH) {
          hinted = true;
          post({ type: EDGE_MESSAGE });
        }
        if (pushed > LEAVE_PUSH) leaving = true;
      }, 50);
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      // A pause ends the burst: pushing starts over.
      const now = performance.now();
      if (now - since > BURST_GAP_MS) {
        pushed = 0;
        hinted = false;
        leaving = false;
      }
      since = now;

      const chain: Element[] = [];
      for (let el = event.target as Element | null; el; el = el.parentElement) chain.push(el);
      const free = chain.some((el) => canScroll(el, event.deltaX, event.deltaY));
      if (leaving && !free) {
        event.preventDefault();
        post({ type: LEAVE_MESSAGE, dy: pixels(event, event.deltaY) });
        return;
      }
      push(event, scrolled(chain), chain);
      if (!free) event.preventDefault();
    };
    document.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      root.style.overscrollBehavior = "";
      document.removeEventListener("wheel", onWheel);
    };
  }, []);
}

/** Pixels of wheel against the app's end before the hint shows, and before the page takes over. */
const HINT_PUSH = 150;
const LEAVE_PUSH = 600;
/** A gap this long between wheel events starts a new burst. */
const BURST_GAP_MS = 400;

/** Where everything under the mouse is scrolled to. */
function scrolled(chain: Element[]) {
  return chain.map((el) => `${el.scrollTop},${el.scrollLeft}`).join(";");
}

function canScroll(el: Element, dx: number, dy: number) {
  const root = el === document.scrollingElement;
  const style = getComputedStyle(el);
  const scrolls = (overflow: string) => root || /auto|scroll|overlay/.test(overflow);
  if (dy && scrolls(style.overflowY) && el.scrollHeight > el.clientHeight + 1) {
    if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 2) return true;
  }
  if (dx && scrolls(style.overflowX) && el.scrollWidth > el.clientWidth + 1) {
    if (dx < 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 2) return true;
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
