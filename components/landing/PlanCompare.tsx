"use client";

import Image from "next/image";
import { type CSSProperties, type ReactNode, useId, useState } from "react";

import { CtaLabel } from "@/components/landing/CtaLabel";
import { GridRow } from "@/components/landing/GridRow";
import { HoverPrefetchLink } from "@/components/landing/HoverPrefetchLink";
import { CheckIcon } from "@/components/landing/LandingIcons";
import { CUSTOM_FROM_STUDENTS, CUSTOM_PRICE, MAX_SESSION_HOURS, PLAN_LIMITS, PLAN_LOOK, PLAN_TEAM, PLUS_PRICE } from "@/components/landing/plan-limits";
import { cn } from "@/lib/utils";

const CONTACT_EMAIL = "contact@riseclassroom.com";
const mail = (subject: string) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

type PlanId = "starter" | "plus" | "custom";

const PLANS: Record<PlanId, { name: string; price: string; per?: string; cta: { label: string; href: string } }> = {
  starter: { name: "Starter", price: "$0", per: "/mo", cta: { label: "Request access", href: "/sign-up" } },
  plus: {
    name: "Plus",
    price: PLUS_PRICE.usd,
    per: "/mo",
    // TODO: point at the Plus sign-up once it exists.
    cta: { label: "Explore Rise Plus", href: mail("Rise Classroom Plus") },
  },
  custom: { name: "Custom", price: `From ${CUSTOM_PRICE.usd}`, per: "/mo", cta: { label: "Talk to our team", href: mail("Rise Classroom for organizations") } },
};
const PLAN_IDS = Object.keys(PLANS) as PlanId[];

type Needs = { students: number; cohorts: number; tracks: number; liveHours: number; recordingDays: number; ai: boolean; reports: boolean };
type Limit = "students" | "cohorts" | "tracks" | "liveHours" | "recordingDays";

/** Slider stops: fine where the plans' limits sit, coarser as numbers grow. */
const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const STOPS: Record<Limit, number[]> = {
  students: [...range(1, 10, 1), ...range(15, 100, 5), ...range(125, 500, 25), ...range(600, 1000, 100)],
  cohorts: range(1, 10, 1),
  tracks: range(1, 25, 1),
  liveHours: [0, 1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 30, 40, 50, 60, 80, 100],
  recordingDays: [1, 3, 7, 14, 30, 60, 90, 180, 365],
};

const PRESETS: { label: string; hint: string; needs: Needs }[] = [
  { label: "Trying it out", hint: "A small group, a few live classes", needs: { students: 8, cohorts: 1, tracks: 1, liveHours: 4, recordingDays: 7, ai: false, reports: false } },
  { label: "Tutor", hint: "One class, weekly live classes", needs: { students: 30, cohorts: 1, tracks: 2, liveHours: 12, recordingDays: 30, ai: false, reports: false } },
  { label: "Bootcamp", hint: "Cohorts back to back, live every week", needs: { students: 90, cohorts: 3, tracks: 8, liveHours: 20, recordingDays: 90, ai: true, reports: true } },
  { label: "School", hint: "Hundreds of learners, many programs", needs: { students: 600, cohorts: 8, tracks: 20, liveHours: 60, recordingDays: 365, ai: true, reports: true } },
];

const LIMIT_COPY: Record<Limit, { label: string; unit: (n: number) => string }> = {
  students: { label: "Students", unit: (n) => `${n} ${n === 1 ? "student" : "students"}` },
  cohorts: { label: "Active cohorts", unit: (n) => `${n} active ${n === 1 ? "cohort" : "cohorts"}` },
  tracks: { label: "Tracks", unit: (n) => `${n} ${n === 1 ? "track" : "tracks"}` },
  liveHours: { label: "Hours of live classes a month", unit: (n) => `${n} ${n === 1 ? "hour" : "hours"} of live classes a month` },
  recordingDays: { label: "Days to keep class recordings", unit: (n) => `${n} ${n === 1 ? "day" : "days"} of recordings` },
};
const LIMITS = Object.keys(LIMIT_COPY) as Limit[];

const fits = (plan: "starter" | "plus", needs: Needs) => LIMITS.every((key) => needs[key] <= PLAN_LIMITS[plan][key]);

function match(needs: Needs): PlanId {
  if (fits("starter", needs) && !needs.ai && !needs.reports) return "starter";
  if (fits("plus", needs)) return "plus";
  return "custom";
}

/** Two-hour live classes a number of hours covers. */
const sessions = (hours: number) => Math.floor(hours / MAX_SESSION_HOURS);

/** Plain reasons the match fits, naming the numbers. */
function reasons(plan: PlanId, needs: Needs): string[] {
  if (plan === "custom") {
    const over = LIMITS.filter((key) => needs[key] > PLAN_LIMITS.plus[key]).map(
      (key) => `${LIMIT_COPY[key].unit(needs[key])} is more than Plus's ${PLAN_LIMITS.plus[key]}.`,
    );
    return [...over, "Custom is sized to you, with branding, single sign-on, data export and a dedicated support team."];
  }
  const limits = PLAN_LIMITS[plan];
  const name = PLANS[plan].name;
  const spare = limits.students - needs.students;
  const out = [
    `Room for ${limits.students} students: yours fit${spare > 0 ? ` with ${spare} ${spare === 1 ? "seat" : "seats"} to spare` : " exactly"}.`,
    `${name} runs up to ${LIMIT_COPY.cohorts.unit(limits.cohorts)} and ${LIMIT_COPY.tracks.unit(limits.tracks)}; you need ${needs.cohorts} and ${needs.tracks}.`,
    needs.liveHours === 0
      ? `No live classes needed yet; you'd still have ${limits.liveHours} hours of them a month.`
      : `${needs.liveHours} hours of live classes a month (about ${Math.max(1, sessions(needs.liveHours))} two-hour ${sessions(needs.liveHours) > 1 ? "classes" : "class"}); ${name} gives you ${limits.liveHours}.`,
    `Recordings stay for ${limits.recordingDays} days${needs.recordingDays < limits.recordingDays ? `, longer than the ${needs.recordingDays} you need` : ""}.`,
  ];
  if (plan === "plus") {
    if (needs.ai) out.push("Early access to Leafy AI is included.");
    if (needs.reports) out.push("Advanced analytics and reporting are included.");
    const tight = LIMITS.filter((key) => needs[key] > PLAN_LIMITS.starter[key]);
    if (tight.length > 0) {
      out.push(`Starter stops at ${tight.slice(0, 3).map((key) => LIMIT_COPY[key].unit(PLAN_LIMITS.starter[key])).join(", ")}${tight.length > 3 ? " and more" : ""}.`);
    }
  } else {
    out.push("It's free, so you can try everything before you grow.");
  }
  return out;
}

/**
 * The /pricing comparison: a short plan finder (a starting point, four
 * sliders, two switches) that picks a plan and says why in numbers, then
 * every detail side by side with the match highlighted.
 */
export function PlanCompare() {
  const [needs, setNeeds] = useState<Needs>(PRESETS[1].needs);
  const best = match(needs);
  const look = PLAN_LOOK[best];
  // Until a number is changed, the first slider shows how to use it.
  const [adjusted, setAdjusted] = useState(false);
  const set = (patch: Partial<Needs>) => setNeeds((current) => ({ ...current, ...patch }));
  const preset = PRESETS.find(
    (p) => LIMITS.every((key) => p.needs[key] === needs[key]) && p.needs.ai === needs.ai && p.needs.reports === needs.reports,
  );

  return (
    <section id="compare" aria-labelledby="compare-title" className="font-landing">
      <GridRow innerClassName="pt-16 pb-8 lg:px-10 lg:pt-24 lg:pb-10">
        <div className="flex flex-col gap-3">
          <h2 id="compare-title" data-reveal="lines" className="text-[32px] leading-[38px] font-medium text-text-primary">
            Not sure which plan?
            <br />
            Tell us about your classroom.
          </h2>
          <p data-reveal="lines" className="max-w-[440px] text-[14px] leading-6 text-text-secondary">
            Start from the closest fit, then adjust. We&apos;ll match you to a plan and show exactly why.
          </p>
        </div>
      </GridRow>

      <GridRow innerClassName="py-8 lg:px-10 lg:py-10">
        <div className="grid overflow-hidden rounded-[16px] bg-white ring-1 ring-landing-line ring-inset lg:grid-cols-[1fr_440px]">
          {/* Your classroom */}
          <div className="flex flex-col p-5 sm:p-8">
            <Step number={1} title="Start from the closest fit" />
            <div role="radiogroup" aria-label="Start from a classroom like yours" className="flex gap-1 overflow-x-auto rounded-full bg-[#f1f4f4] p-1">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  role="radio"
                  aria-checked={preset === p}
                  onClick={() => setNeeds(p.needs)}
                  className={cn(
                    "h-9 flex-1 rounded-full px-3 text-[13px] leading-5 font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-300",
                    preset === p ? "bg-white text-text-primary shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : "text-text-secondary hover:text-text-primary",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <Step number={2} title="Adjust to your numbers" hint="Drag a slider, or use − and +" className="mt-8" />
            <div className="flex flex-col divide-y divide-dashed divide-landing-line">
              {LIMITS.map((key, i) => (
                <Slider
                  key={key}
                  coach={i === 0 && !adjusted}
                  label={LIMIT_COPY[key].label}
                  stops={STOPS[key]}
                  value={needs[key]}
                  onChange={(value) => {
                    setAdjusted(true);
                    set({ [key]: value });
                  }}
                  note={
                    key === "liveHours"
                      ? needs.liveHours === 0
                        ? "None for now"
                        : `About ${Math.max(1, sessions(needs.liveHours))} two-hour ${sessions(needs.liveHours) > 1 ? "classes" : "class"}`
                      : key === "recordingDays"
                        ? "How long learners can rewatch a class"
                        : undefined
                  }
                />
              ))}
              <Toggle checked={needs.ai} onChange={(ai) => set({ ai })} label="Leafy AI for your learners" hint="Instant explanations, summaries and support" />
              <Toggle checked={needs.reports} onChange={(reports) => set({ reports })} label="Detailed reports" hint="Advanced analytics on progress and engagement" />
            </div>
          </div>

          {/* The match */}
          <div className="flex flex-col gap-4 border-t border-landing-line bg-[#f8fafa] p-5 sm:p-8 lg:border-t-0 lg:border-l" aria-live="polite">
            {/* Wears the matched plan's own card gradient; the gradients cross-fade as the match changes. */}
            <div
              className={cn(
                "relative isolate overflow-hidden rounded-[12px] p-6 transition-colors duration-700",
                look.dark ? "text-white" : "text-text-primary",
              )}
              style={{ backgroundColor: look.base }}
            >
              {PLAN_IDS.map((id) => (
                <Image
                  key={id}
                  src={`/landing/v2/gradients/${PLAN_LOOK[id].gradient}.webp`}
                  alt=""
                  fill
                  sizes="440px"
                  unoptimized
                  className={cn("-z-1 object-cover transition-opacity duration-700", best === id ? "opacity-100" : "opacity-0")}
                />
              ))}
              <span aria-hidden className="landing-grain -z-1" />
              <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[12px] ring-1 ring-black/[0.06] ring-inset" />
              <p className="relative text-[13px] leading-5 opacity-75">Your best fit</p>
              <div key={best} className="relative flex items-baseline justify-between gap-4 motion-safe:animate-[compare-in_500ms_cubic-bezier(0.16,1,0.3,1)]">
                <h3 className="font-tomato text-[36px] leading-[44px] font-semibold">{PLANS[best].name}</h3>
                <p className="font-tomato text-[20px] leading-7 font-semibold">
                  {PLANS[best].price}
                  {PLANS[best].per && <span className="ml-0.5 text-[13px] font-medium opacity-70">{PLANS[best].per}</span>}
                </p>
              </div>
              <ul className="relative mt-4 flex flex-col gap-2">
                {reasons(best, needs).map((reason) => (
                  <li key={reason} className="flex gap-2.5 text-[13px] leading-5 opacity-90">
                    <span aria-hidden className={cn("mt-[7px] size-1.5 shrink-0 rounded-full", look.dark ? "bg-landing-lavender" : "bg-brand-900")} />
                    {reason}
                  </li>
                ))}
              </ul>
              <HoverPrefetchLink
                href={PLANS[best].cta.href}
                className={cn(
                  "landing-cta relative mt-6 flex h-11 w-full items-center justify-center rounded-full font-tomato text-[14px] leading-5 font-medium",
                  look.dark
                    ? "bg-white text-brand-950 [--cta-fill:var(--color-landing-lavender)]"
                    : "bg-brand-950 text-white",
                )}
              >
                <CtaLabel>{PLANS[best].cta.label}</CtaLabel>
              </HoverPrefetchLink>
            </div>

            <ul className="flex flex-col">
              {PLAN_IDS.map((id) => (
                <PlanFit key={id} id={id} needs={needs} best={best === id} />
              ))}
            </ul>
          </div>
        </div>
      </GridRow>

      <CompareTable best={best} />
    </section>
  );
}

/** A numbered instruction above a part of the finder. */
function Step({ number, title, hint, className }: { number: number; title: string; hint?: string; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-center gap-2.5", className)}>
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-950 font-tomato text-[12px] leading-none font-semibold text-white">
        {number}
      </span>
      <p className="text-[14px] leading-5 font-semibold text-text-primary">
        {title}
        {hint && <span className="ml-2 font-normal text-text-secondary">{hint}</span>}
      </p>
    </div>
  );
}

function Slider({
  label,
  stops,
  value,
  onChange,
  note,
  coach,
}: {
  label: string;
  stops: number[];
  value: number;
  onChange: (value: number) => void;
  note?: string;
  /** Point at the handle and show it's meant to be dragged. */
  coach?: boolean;
}) {
  const id = useId();
  // The slider moves over stop positions, so small numbers get room.
  const index = Math.max(0, stops.findIndex((stop) => stop >= value));
  const last = stops.length - 1;
  const fill = (index / last) * 100;
  const step = (by: number) => onChange(stops[Math.min(Math.max(index + by, 0), last)]);
  return (
    <div className="flex flex-col gap-3 py-4">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="flex flex-col text-[14px] leading-5 font-medium text-text-primary">
          {label}
          {note && <span className="text-[12px] leading-4 font-normal text-text-secondary">{note}</span>}
        </label>
        <div className="flex shrink-0 items-center gap-1">
          <StepButton label={`Fewer ${label.toLowerCase()}`} disabled={index === 0} onClick={() => step(-1)}>
            −
          </StepButton>
          <span className="min-w-[3ch] text-center font-landing text-[20px] leading-7 font-semibold text-text-primary tabular-nums">
            {stops[index]}
            {index === last && "+"}
          </span>
          <StepButton label={`More ${label.toLowerCase()}`} disabled={index === last} onClick={() => step(1)}>
            +
          </StepButton>
        </div>
      </div>
      <div className="relative">
        <input
          id={id}
          type="range"
          min={0}
          max={last}
          value={index}
          onChange={(event) => onChange(stops[Number(event.target.value)])}
          style={{ "--fill": `${fill}%` } as CSSProperties}
          className="plan-slider"
        />
        {coach && (
          <span
            aria-hidden
            style={{ left: `calc(${fill}% + ${10 - (fill / 100) * 20}px)` }}
            className="pointer-events-none absolute bottom-full mb-2 -translate-x-1/2"
          >
            <span className="plan-coach flex items-center gap-1.5 rounded-full bg-brand-950 px-3 py-1.5 text-[12px] leading-4 font-medium whitespace-nowrap text-white shadow-[0_4px_12px_rgb(16_22_79/0.3)]">
              <span aria-hidden>↔</span>
              Drag to adjust
            </span>
            <span className="absolute top-full left-1/2 -translate-x-1/2 border-x-[5px] border-t-[5px] border-x-transparent border-t-brand-950" />
          </span>
        )}
      </div>
    </div>
  );
}

function StepButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-8 items-center justify-center rounded-full bg-[#f1f4f4] text-[18px] leading-none font-medium text-text-primary transition-colors duration-200 hover:bg-brand-100 disabled:opacity-35 disabled:hover:bg-[#f1f4f4]"
    >
      {children}
    </button>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (value: boolean) => void; label: string; hint: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex items-center justify-between gap-4 py-4 text-left">
      <span className="flex flex-col">
        <span className="text-[14px] leading-5 font-medium text-text-primary">{label}</span>
        <span className="text-[12px] leading-4 text-text-secondary">{hint}</span>
      </span>
      <span className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors duration-300", checked ? "bg-brand-900" : "bg-neutral-200")}>
        <span
          className={cn(
            "absolute top-1 left-1 size-4 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.2)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
            checked && "translate-x-4",
          )}
        />
      </span>
    </button>
  );
}

/** One line on how a plan fits: it does, or what it's too small for. */
function PlanFit({ id, needs, best }: { id: PlanId; needs: Needs; best: boolean }) {
  let verdict: string;
  let ok = true;
  if (id === "custom") {
    verdict = "No set limits, built around you";
  } else {
    const over = LIMITS.filter((key) => needs[key] > PLAN_LIMITS[id][key]);
    const missing = id === "starter" ? [needs.ai && "Leafy AI", needs.reports && "detailed reports"].filter(Boolean) : [];
    ok = over.length === 0 && missing.length === 0;
    verdict = ok
      ? "Fits everything you need"
      : over.length > 0
        ? `Too small: holds up to ${LIMIT_COPY[over[0]].unit(PLAN_LIMITS[id][over[0]])}`
        : `No ${missing.join(" or ")}`;
  }
  return (
    <li className="flex items-center justify-between gap-3 border-b border-dashed border-landing-line py-3 last:border-b-0">
      <span className="flex items-center gap-2.5">
        <span aria-hidden className={cn("size-2 rounded-full", best ? "bg-brand-900" : ok ? "bg-neutral-300" : "bg-[#f97316]")} />
        <span className="text-[14px] leading-5 font-medium text-text-primary">{PLANS[id].name}</span>
      </span>
      <span className={cn("text-right text-[12px] leading-4", ok ? "text-text-secondary" : "text-[#c2410c]")}>{verdict}</span>
    </li>
  );
}

type Row = { label: string; values: [ReactNode, ReactNode, ReactNode]; hint?: string };

const YES = (
  <>
    <CheckIcon className="[&_path:first-child]:fill-brand-900" />
    <span className="sr-only">Included</span>
  </>
);
const NO = (
  <>
    <span aria-hidden className="text-text-secondary">–</span>
    <span className="sr-only">Not included</span>
  </>
);
const SIZED = "Sized to you";

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: "People and programs",
    rows: [
      { label: "Students", values: [`Up to ${PLAN_LIMITS.starter.students}`, `Up to ${PLAN_LIMITS.plus.students}`, `${CUSTOM_FROM_STUDENTS}+`] },
      {
        label: "Active cohorts",
        hint: "Cohorts running at the same time",
        values: [`${PLAN_LIMITS.starter.cohorts}`, `${PLAN_LIMITS.plus.cohorts}`, SIZED],
      },
      { label: "Tracks", hint: "Learning programs you can run", values: [`${PLAN_LIMITS.starter.tracks}`, `${PLAN_LIMITS.plus.tracks}`, SIZED] },
      { label: "Instructors", values: [`${PLAN_TEAM.starter.instructors}`, `${PLAN_TEAM.plus.instructors}`, SIZED] },
      { label: "Mentors", hint: "Guide learners one to one", values: [PLAN_TEAM.starter.mentors, PLAN_TEAM.plus.mentors, "Unlimited"] },
    ],
  },
  {
    title: "Live classes",
    rows: [
      {
        label: "Hours of live classes a month",
        values: [`${PLAN_LIMITS.starter.liveHours} hours`, `${PLAN_LIMITS.plus.liveHours} hours`, SIZED],
      },
      {
        label: "Class recordings kept",
        hint: "How long learners can rewatch a class",
        values: [`${PLAN_LIMITS.starter.recordingDays} days`, `${PLAN_LIMITS.plus.recordingDays} days`, SIZED],
      },
      { label: "Longest live class", values: [`${MAX_SESSION_HOURS} hours`, `${MAX_SESSION_HOURS} hours`, SIZED] },
      {
        label: "Two-hour live classes a month",
        hint: "If every class runs the full two hours",
        values: [`${sessions(PLAN_LIMITS.starter.liveHours)}`, `${sessions(PLAN_LIMITS.plus.liveHours)}`, SIZED],
      },
    ],
  },
  {
    title: "Teaching and insight",
    rows: [
      { label: "Curriculum, lessons and assignments", values: [YES, YES, YES] },
      { label: "Progress tracking", values: ["Basic progress view", "Advanced analytics and reporting", "Advanced analytics and reporting"] },
      { label: "Leafy AI", values: [NO, "Early access", "Early access"] },
      { label: "Priority support", values: [NO, YES, YES] },
    ],
  },
  {
    title: "For organizations",
    rows: [
      { label: "Custom branding", values: [NO, NO, YES] },
      { label: "Single sign-on (SSO)", values: [NO, NO, YES] },
      { label: "Dedicated support", values: [NO, NO, YES] },
      { label: "Data export", values: [NO, NO, YES] },
    ],
  },
];

function CompareTable({ best }: { best: PlanId }) {
  const column = (id: PlanId) => cn("transition-colors duration-500", best === id && "bg-brand-50");
  return (
    <GridRow innerClassName="pb-16 lg:pb-24">
      <div className="pt-12 lg:px-10 lg:pt-16">
        <h2 data-reveal="lines" className="text-[32px] leading-[38px] font-medium text-text-primary">
          Every detail,
          <br />
          side by side
        </h2>
      </div>
      <div role="table" aria-label="Plan comparison" className="mt-6 lg:px-10">
        {/* Plan names stay in view while the rows scroll past. */}
        <div role="row" className="sticky top-[64px] z-10 grid grid-cols-3 border-b border-landing-line bg-white lg:top-[80px] lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <span role="columnheader" className="hidden lg:block" />
          {PLAN_IDS.map((id) => (
            <span key={id} role="columnheader" className={cn("flex flex-col gap-0.5 px-3 py-4", column(id))}>
              <span className="flex items-center gap-2 text-[16px] leading-6 font-semibold text-text-primary">
                {PLANS[id].name}
                {best === id && <span className="rounded-full bg-brand-900 px-1.5 text-[10px] leading-4 font-medium text-white">Your match</span>}
              </span>
              <span className="text-[13px] leading-5 text-text-secondary">
                {PLANS[id].price}
                {PLANS[id].per}
              </span>
            </span>
          ))}
        </div>

        {GROUPS.map((group) => (
          <div key={group.title} role="rowgroup">
            <p role="row" className="pt-8 pb-2 font-tomato text-[13px] leading-5 font-medium tracking-wide text-brand-500 uppercase">
              <span role="rowheader">{group.title}</span>
            </p>
            {group.rows.map((row) => (
              <div key={row.label} role="row" className="grid grid-cols-3 border-b border-dashed border-landing-line lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
                <span role="rowheader" className="col-span-3 flex flex-col pt-3 lg:col-span-1 lg:py-3.5">
                  <span className="text-[14px] leading-5 font-medium text-text-primary">{row.label}</span>
                  {row.hint && <span className="text-[12px] leading-4 text-text-secondary">{row.hint}</span>}
                </span>
                {row.values.map((value, i) => (
                  <span key={i} role="cell" className={cn("flex items-center px-3 py-3 text-[14px] leading-5 text-text-primary lg:py-3.5", column(PLAN_IDS[i]))}>
                    {value}
                  </span>
                ))}
              </div>
            ))}
          </div>
        ))}

        <div className="grid grid-cols-3 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <span className="hidden lg:block" />
          {PLAN_IDS.map((id) => (
            <div key={id} className={cn("px-2 pt-5 pb-2 lg:px-3", column(id))}>
              <HoverPrefetchLink
                href={PLANS[id].cta.href}
                className={cn(
                  "landing-cta flex h-10 items-center justify-center rounded-full px-2 text-center font-tomato text-[12px] leading-4 font-medium lg:text-[14px]",
                  best === id ? "bg-brand-950 text-white" : "bg-white text-brand-950 ring-1 ring-landing-line ring-inset [--cta-fill:var(--color-brand-950)] [--cta-ink:white]",
                )}
              >
                <CtaLabel>{PLANS[id].cta.label}</CtaLabel>
              </HoverPrefetchLink>
            </div>
          ))}
        </div>
      </div>
    </GridRow>
  );
}
