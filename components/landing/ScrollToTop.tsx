"use client";

import { useLayoutEffect } from "react";

/**
 * Starts the page at the top. The landing pages are wrapped in a
 * display: contents element, which has no box, so Next thinks the new page is
 * already on screen and keeps the previous page's scroll (often the footer).
 */
export function ScrollToTop() {
  useLayoutEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return null;
}
