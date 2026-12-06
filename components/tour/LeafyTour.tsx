"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useIsFetching, useQuery } from "@tanstack/react-query";

import { useOptionalCompanion } from "@/components/mascot/Companion";
import { InteractiveMascot } from "@/components/mascot/InteractiveMascot";
import { TEAL_PALETTE, type MascotMood } from "@/components/mascot/Mascot";
import { Spotlight } from "@/components/tour/Spotlight";
import { track } from "@/lib/analytics/track";
import {
  nextLeafyTourPage,
  setLeafyTourRun,
  startLeafyTour,
  useLeafyTourRun,
} from "@/lib/leafy-tour-run";
import { sessionQuery } from "@/lib/session-query";

/* Each step points at the element marked `data-tour="<target>"`. A target that
   isn't on screen, such as the sidebar on a phone or a locked module when none
   are locked, centres the card instead. */
export type LeafyTourStep = {
  target: string;
  title: string;
  body: string;
  mood: MascotMood;
};

/* Leafy's last word on most pages: it's always in the corner. */
const leafyStep = (title: string, body: string): LeafyTourStep => ({
  target: "leafy",
  title,
  body,
  mood: "celebrate",
});

export const leafyTours = {
  dashboard: [
    {
      target: "greeting",
      title: "Hi, I’m Leafy!",
      body: "I’m your learning companion, and I grow a little with every lesson you finish. Let me show you around your dashboard. It takes less than a minute.",
      mood: "happy",
    },
    {
      target: "continue-learning",
      title: "Pick up where you left off",
      body: "Your next lesson is always here, with how far you’ve got through your track.",
      mood: "thinking",
    },
    {
      target: "upcoming-events",
      title: "See what’s coming up",
      body: "Your next live classes show here. When one opens, a Join button appears.",
      mood: "happy",
    },
    {
      target: "recent-activity",
      title: "Look back at your work",
      body: "Lessons you’ve finished and work you’ve handed in, day by day.",
      mood: "thinking",
    },
    {
      target: "deadlines",
      title: "Stay ahead of deadlines",
      body: "Assignments and tasks due soon. Anything due today is marked in red, so start there.",
      mood: "worried",
    },
    {
      target: "nav:/student/control-tower",
      title: "Plan your week",
      body: "Control Tower is your weekly check-in: set your goals, note your mentor meetings and reflect on the week.",
      mood: "proud",
    },
    leafyStep(
      "I’ll be right here",
      "Tap me any time to see what matters today. I’ll also give you a heads-up before a live class starts.",
    ),
  ],
  learning: [
    {
      target: "curriculum-header",
      title: "Your curriculum",
      body: "Every module on your track lives here, in the order you’ll take them.",
      mood: "happy",
    },
    {
      target: "current-module",
      title: "Your current module",
      body: "It opens by itself. See what’s in it and how many lessons you’ve done, then jump back in.",
      mood: "thinking",
    },
    {
      target: "locked-module",
      title: "Locked modules",
      body: "A lock means your instructor hasn’t opened that module yet. It unlocks when your class gets there.",
      mood: "thinking",
    },
    leafyStep(
      "Watch me grow",
      "Every lesson you finish helps me grow, from a sprout all the way to full bloom.",
    ),
  ],
  assignments: [
    {
      target: "assignments-header",
      title: "All your assignments",
      body: "Assignments from every lesson and your weekly tasks, in one place.",
      mood: "happy",
    },
    {
      target: "assignment-tabs",
      title: "Sorted by where they’re at",
      body: "To do, Submitted, Reviewed and Missed. Your results and your instructor’s feedback are under Reviewed.",
      mood: "thinking",
    },
    {
      target: "assignment-list",
      title: "Hand in your work",
      body: "Each one shows how to submit it (a link, a file or text) and when it’s due. Open an assignment to read the brief and hand it in.",
      mood: "proud",
    },
    leafyStep(
      "I’ll keep an eye on deadlines",
      "When something’s due soon, tap me and I’ll point you to it.",
    ),
  ],
  live: [
    {
      target: "join-link",
      title: "Join with a link",
      body: "Got a session link from your instructor or mentor? Paste it here to join.",
      mood: "happy",
    },
    {
      target: "week-picker",
      title: "Pick a day",
      body: "Days with a dot have live sessions. Tap one to see what’s on.",
      mood: "thinking",
    },
    {
      target: "day-sessions",
      title: "Join when it’s live",
      body: "Your sessions for that day. The Join button turns on when the session opens.",
      mood: "happy",
    },
    {
      target: "calendar-link",
      title: "See the whole month",
      body: "The calendar shows your live sessions and events for the whole month. Open it from the calendar icon at the top.",
      mood: "proud",
    },
    leafyStep(
      "I’ll give you a heads-up",
      "Shortly before a class starts, I’ll pop up wherever you are with a link to join.",
    ),
  ],
  calendar: [
    {
      target: "calendar-month",
      title: "Your month at a glance",
      body: "Move between months with the arrows. Today is highlighted.",
      mood: "happy",
    },
    {
      target: "calendar-filter",
      title: "Filter what you see",
      body: "Show just events or just live sessions, or only the tracks you care about.",
      mood: "thinking",
    },
    {
      target: "calendar-grid",
      title: "Open a day or an event",
      body: "Tap a day to see everything on it, or an event for its time and details.",
      mood: "proud",
    },
  ],
} satisfies Record<string, LeafyTourStep[]>;

export type LeafyTourName = keyof typeof leafyTours;

/* Whether the full tour has played for this student on this browser. The
   dashboard's own key is from before the full tour, when only that page's
   tour played by itself: a student who saw it isn't shown the tour again. */
const seenKeys = (userId: string) => [
  `leafy-tour-seen:${userId}`,
  `dashboard-tour-seen:${userId}`,
];

function readSeen(userId: string): boolean {
  try {
    return seenKeys(userId).some((key) => localStorage.getItem(key) === "1");
  } catch {
    return false;
  }
}

function writeSeen(userId: string): void {
  try {
    localStorage.setItem(seenKeys(userId)[0]!, "1");
  } catch {
    /* Without storage the tour simply offers itself again next visit. */
  }
}

/* How long the page must have finished loading before the tour opens. */
const settleDelay = 600;

/* The longest the tour waits for the page's data before opening anyway. */
const maxDataWait = 10_000;

/* Opens this page's part of Leafy's full tour while that tour is on this page.
   The tour starts from the button in Leafy's corner, and by itself once: on
   the dashboard, right after a new student meets Leafy. It counts as seen as
   soon as it starts, so leaving halfway doesn't bring it back. Students who
   asked Leafy to stay quiet don't get it by itself. */
export function useLeafyTour(tour: LeafyTourName) {
  /* Off outside the student area, where there is no Leafy. */
  const companion = useOptionalCompanion();
  const planted = companion?.planted ?? false;
  const quiet = companion?.quiet ?? true;
  const userId = useQuery(sessionQuery()).data?.user.id;
  const run = useLeafyTourRun();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (tour !== "dashboard" || !userId || !planted || quiet || readSeen(userId)) return;
    writeSeen(userId);
    startLeafyTour();
  }, [tour, userId, planted, quiet]);

  /* Waits for the page's data, so Leafy points at real content rather than
     skeletons, or at a spot that isn't there yet. The page's cards load their
     own data, so this waits until nothing is loading at all. */
  const loading = useIsFetching() > 0;
  const [waitedTooLong, setWaitedTooLong] = React.useState(false);

  React.useEffect(() => {
    if (!planted || run !== tour) return;
    /* A request that never ends doesn't hold the tour back for good. */
    const timer = setTimeout(() => setWaitedTooLong(true), maxDataWait);
    return () => clearTimeout(timer);
  }, [tour, run, planted]);

  React.useEffect(() => {
    if (!planted || run !== tour || (loading && !waitedTooLong)) return;
    /* Lets the meeting dialog close and the page settle first. Anything that
       starts loading in the meantime cancels this and waits again. */
    const timer = setTimeout(() => setOpen(true), settleDelay);
    return () => clearTimeout(timer);
  }, [tour, run, planted, loading, waitedTooLong]);

  const next = nextLeafyTourPage(tour);

  const close = React.useCallback(
    (finished: boolean) => {
      setOpen(false);
      track(`${tour}_tour_${finished ? "finished" : "skipped"}`);
      if (finished && next) {
        setLeafyTourRun(next.tour);
        router.push(next.href);
      } else {
        setLeafyTourRun(null);
      }
    },
    [tour, next, router],
  );

  return { open, close, nextLabel: next?.label };
}

/* Leafy walking a student through one page, as part of the full tour. Drop it
   anywhere on the page: it opens and closes itself. */
export function LeafyTour({ tour }: { tour: LeafyTourName }) {
  const { open, close, nextLabel } = useLeafyTour(tour);
  /* Mounted only while open, so every run starts from the first step. */
  return open ? (
    <LeafyTourSteps
      steps={leafyTours[tour]}
      onClose={close}
      finishLabel={nextLabel ? `Next: ${nextLabel}` : "Done"}
    />
  ) : null;
}

function LeafyTourSteps({
  steps,
  onClose,
  finishLabel,
}: {
  steps: LeafyTourStep[];
  onClose: (finished: boolean) => void;
  /* The last step's button: "Done", or where the tour goes next. */
  finishLabel: string;
}): React.JSX.Element {
  const growth = useOptionalCompanion()?.growth ?? 0;
  const [index, setIndex] = React.useState(0);
  const step = steps[index]!;
  const last = index === steps.length - 1;

  const next = React.useCallback(() => {
    if (last) onClose(true);
    else setIndex((current) => current + 1);
  }, [last, onClose]);
  const back = React.useCallback(
    () => setIndex((current) => Math.max(0, current - 1)),
    [],
  );
  const end = React.useCallback(() => onClose(false), [onClose]);

  return (
    <Spotlight
      target={step.target}
      title={step.title}
      body={step.body}
      index={index}
      count={steps.length}
      leading={
        <InteractiveMascot
          key={`mascot-${step.target}`}
          growth={growth}
          mood={step.mood}
          palette={TEAL_PALETTE}
          size={64}
          className="-mt-1 shrink-0"
          label="Leafy, your learning companion"
        />
      }
      onClose={end}
      onNext={next}
      onBack={index > 0 ? back : undefined}
      nextLabel={last ? finishLabel : "Next"}
    />
  );
}
