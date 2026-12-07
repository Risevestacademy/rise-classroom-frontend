"use client";

import * as React from "react";

/* Leafy's full tour: each student page's tour in turn. Finishing one page's
   tour opens the next page, where its own tour picks up. */
export const leafyTourPages = [
  { tour: "dashboard", href: "/student/dashboard", label: "Dashboard" },
  { tour: "learning", href: "/student/my-learning", label: "My Learning" },
  { tour: "assignments", href: "/student/assignments", label: "Assignments" },
  { tour: "live", href: "/student/live", label: "Live sessions" },
  { tour: "calendar", href: "/student/calendar", label: "Calendar" },
] as const;

export type LeafyTourPage = (typeof leafyTourPages)[number]["tour"];

/* The page whose part of the tour is due next. Kept for the browser tab, so
   it survives moving between pages but not a new visit. */
const runKey = "leafy-tour-run";
const runChanged = "rise:leafy-tour-run";

function readRun(): string | null {
  try {
    return sessionStorage.getItem(runKey);
  } catch {
    return null;
  }
}

function writeRun(page: LeafyTourPage | null): void {
  try {
    if (page) sessionStorage.setItem(runKey, page);
    else sessionStorage.removeItem(runKey);
  } catch {
    /* Without storage the tour stops at the end of the page it's on. */
  }
  window.dispatchEvent(new Event(runChanged));
}

function subscribe(onChange: () => void) {
  window.addEventListener(runChanged, onChange);
  return () => window.removeEventListener(runChanged, onChange);
}

/* The page the running tour is on, or null when no tour is running. */
export function useLeafyTourRun(): string | null {
  return React.useSyncExternalStore(subscribe, readRun, () => null);
}

/* Starts the full tour from its first page, and says where that page is. */
export function startLeafyTour(): string {
  const first = leafyTourPages[0];
  writeRun(first.tour);
  return first.href;
}

/* The page after `page`, or undefined after the last one. */
export function nextLeafyTourPage(page: string) {
  const at = leafyTourPages.findIndex((item) => item.tour === page);
  return at === -1 ? undefined : leafyTourPages[at + 1];
}

/* Moves the running tour on to `page`, or ends it with null. */
export function setLeafyTourRun(page: LeafyTourPage | null): void {
  writeRun(page);
}
