/**
 * Answers the app's API calls inside the showcase tablet, so the real screens
 * run on demo data and nothing reaches the backend. Writes succeed with a
 * plausible echo, which is enough for the screens to show their success states.
 */

export type MockRequest = {
  method: string;
  /** The API path without the `/api/backend` prefix, e.g. `/admin/cohorts`. */
  path: string;
  query: URLSearchParams;
  body: unknown;
};

/** What the backend would send back: the full JSON body, envelope included. */
export type MockHandler = (request: MockRequest, match: RegExpMatchArray) => unknown;

export type MockRoute = [method: string, pattern: RegExp, handler: MockHandler];

const API_PREFIX = "/api/backend";

/** Every resource endpoint wraps its payload like this. */
export const ok = <T>(data: T) => ({ success: true, data });

export const page = <T>(items: T[], query?: URLSearchParams) => {
  const limit = Number(query?.get("limit") ?? items.length) || items.length || 1;
  return ok({ items, page: 1, limit, total: items.length, totalPages: Math.max(1, Math.ceil(items.length / limit)) });
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function readBody(input: RequestInfo | URL, init?: RequestInit) {
  const raw = init?.body ?? (input instanceof Request ? await input.clone().text() : undefined);
  if (typeof raw !== "string") return raw ?? undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/** Unanswered calls, for spotting a screen that still needs demo data. */
const unmocked = new Set<string>();

let routes: MockRoute[] = [];

/** Swaps the routes in place, so switching role doesn't stack fetch patches. */
export function setMockRoutes(next: MockRoute[]) {
  routes = next;
}

let installed = false;

export function installMockFetch() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const realFetch = window.fetch.bind(window);

  window.fetch = async (input, init) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin || !url.pathname.startsWith(API_PREFIX)) {
      return realFetch(input, init);
    }

    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const path = url.pathname.slice(API_PREFIX.length) || "/";
    const request: MockRequest = { method, path, query: url.searchParams, body: await readBody(input, init) };
    if (process.env.NODE_ENV === "development") {
      const log = ((window as unknown as { __showcaseLog?: string[] }).__showcaseLog ??= []);
      log.push(`${method} ${path}${url.search}`);
    }

    // A beat of latency so loading states and optimistic updates read naturally.
    await new Promise((resolve) => setTimeout(resolve, method === "GET" ? 120 : 350));

    for (const [routeMethod, pattern, handler] of routes) {
      if (routeMethod !== method) continue;
      const match = path.match(pattern);
      if (match) return json(200, handler(request, match));
    }

    const key = `${method} ${path}`;
    if (!unmocked.has(key)) {
      unmocked.add(key);
      if (process.env.NODE_ENV === "development") {
        console.warn("[showcase] no demo data for", key);
        (window as unknown as { __showcaseUnmocked: Set<string> }).__showcaseUnmocked = unmocked;
      }
    }
    // Writes nobody planned for still look like they worked.
    if (method !== "GET") return json(200, ok(request.body ?? {}));
    return json(404, { success: false, message: "Not part of the demo" });
  };
}
