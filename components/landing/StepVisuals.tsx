"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { LayersIcon, PointerIcon, SparkleIcon } from "@/components/landing/LandingIcons";
import { cn } from "@/lib/utils";

/**
 * Steps through `count` states every `ms` while the element is on screen,
 * like the design's after-delay prototype loops. Holds the first state when
 * reduced motion is on.
 */
function useCycle(count: number, ms: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry.isIntersecting) timer = window.setInterval(() => setIndex((i) => (i + 1) % count), ms);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [count, ms]);

  return [ref, index] as const;
}

/** A soft film grain, so the gradients read as printed rather than flat. */
function Grain({ opacity = 0.25 }: { opacity?: number }) {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 size-full mix-blend-overlay" style={{ opacity }}>
      <filter id="landing-grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.6 -0.4" />
      </filter>
      <rect width="100%" height="100%" filter="url(#landing-grain)" />
    </svg>
  );
}

/** Concentric blurred discs, from the design's "Request access" card. */
function Cloud({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute rounded-full bg-[radial-gradient(circle,#080d38_0%,#4f59c7_24%,#929bff_44%,#d5d9ff_72%,transparent_100%)] blur-[18px]",
        className,
      )}
    />
  );
}

/** Step 1: a pointer drifts in and presses "Request access" among drifting clouds. */
export function RequestAccessVisual() {
  const [ref, beat] = useCycle(2, 1800);
  return (
    <div ref={ref} className="relative h-[168px] overflow-hidden rounded-[6px] bg-[#e6e8ff]">
      <Cloud className="-top-[65px] -left-[75px] size-[322px] animate-[landing-drift_14s_ease-in-out_infinite]" />
      <Cloud className="top-[157px] left-[142px] size-[180px] animate-[landing-drift_11s_ease-in-out_infinite_reverse]" />
      <Cloud className="top-[182px] -left-[18px] size-[180px] animate-[landing-drift_12s_ease-in-out_infinite]" />
      <Cloud className="-top-[21px] left-[147px] size-[180px] animate-[landing-drift_15s_ease-in-out_infinite_reverse]" />
      <Grain opacity={0.2} />
      <span
        className={cn(
          "absolute top-[56px] left-1/2 flex h-[56px] w-[135px] -translate-x-1/2 items-center justify-center rounded-full bg-brand-900 font-tomato text-[14px] leading-5 font-medium text-white transition-transform duration-200",
          beat === 1 && "scale-[0.95]",
        )}
      >
        Request access
        {/* The press sends a ring out from the button. */}
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 rounded-full ring-2 ring-white/70 transition-[transform,opacity] duration-700 ease-out",
            beat === 1 ? "scale-125 opacity-0" : "scale-100 opacity-0 duration-0",
          )}
        />
      </span>
      <PointerIcon
        className={cn(
          "absolute top-[92px] left-[167px] transition-transform duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
          beat === 0 ? "translate-x-6 translate-y-5" : "translate-x-0 translate-y-0",
        )}
      />
    </div>
  );
}

const SETUP = [
  { title: "Complete your profile", kind: "profile", sparks: [[193, 102, 38], [52, 64, 28]] },
  { title: "Create Cohort", kind: "Stallion 2026", sparks: [[197, 100, 26], [56, 75, 21]] },
  { title: "Add tracks", kind: "Product Design", sparks: [[187, 92, 37], [51, 70, 28]] },
  { title: "Add tracks", kind: "Frontend Dev", sparks: [[186, 91, 38], [51, 70, 28]] },
] as const;

/** Step 2: profile, cohort, then tracks, with the sparkles hopping between them. */
export function SetupVisual() {
  const [ref, index] = useCycle(SETUP.length, 2200);
  const state = SETUP[index];
  return (
    <div ref={ref} className="relative h-[168px] overflow-hidden rounded-[6px] bg-[#eaf4ff] font-landing">
      {state.sparks.map(([x, y, size], i) => (
        <SparkleIcon
          key={i}
          className="absolute transition-all duration-300 ease-out"
          style={{ left: x, top: y, width: size, height: size }}
        />
      ))}
      {SETUP.map((s, i) => (
        <div
          key={i}
          aria-hidden={i !== index}
          className={cn(
            "absolute inset-x-0 flex flex-col items-center gap-2 transition-[opacity,transform] duration-300 ease-out",
            s.kind === "profile" ? "top-[44px]" : "top-[54px]",
            i === index ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
          )}
        >
          <p className="text-[14px] leading-5 font-medium tracking-[-0.14px] text-black">{s.title}</p>
          {s.kind === "profile" ? (
            <span className="flex h-[52px] items-center gap-1 rounded-full bg-white py-1.5 pr-3 pl-1.5">
              <Avatar />
              <span className="flex flex-col">
                <span className="text-[14px] leading-5 font-medium tracking-[-0.14px] text-text-primary">Your Profile</span>
                <span className="text-[13px] leading-[18px] text-text-secondary">Super Admin</span>
              </span>
            </span>
          ) : (
            <span className="flex h-8 items-center gap-1 rounded-full bg-white px-3.5 text-[13px] leading-[18px] text-text-secondary">
              {s.kind === "Stallion 2026" ? <CohortIcon /> : <LayersIcon className="size-5 text-text-secondary" />}
              {s.kind}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function Avatar() {
  return (
    <span aria-hidden className="relative flex size-10 items-end justify-center overflow-hidden rounded-full bg-[#c2d6ff]">
      <span className="absolute top-[9px] size-[13px] rounded-full bg-white" />
      <span className="mb-[-10px] h-[22px] w-[28px] rounded-full bg-white" />
    </span>
  );
}

function CohortIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden className="text-text-secondary">
      {[
        [9.5, 3.5],
        [6.5, 9.5],
        [12.5, 9.5],
        [3.5, 15.5],
        [9.5, 15.5],
        [15.5, 15.5],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" stroke="currentColor" strokeWidth="1.2" />
      ))}
    </svg>
  );
}

const INVITES = ["Invite Instructors.", "Invite Students.", "Invite Mentors."];

/** Step 3: a grainy gradient whose line rolls through who you can invite. */
export function InviteVisual() {
  const [ref, index] = useCycle(INVITES.length, 2000);
  return (
    <div
      ref={ref}
      className="relative h-[168px] overflow-hidden rounded-[6px] bg-[linear-gradient(225deg,#e7ffa0_0%,#8fd3b4_30%,#2b7bb0_58%,#0d3a91_80%,#0b1f7a_100%)] bg-[length:160%_160%] [animation:landing-pan_12s_ease-in-out_infinite_alternate]"
    >
      <span aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_80%_at_15%_10%,rgb(254_255_220/0.55),transparent_60%)]" />
      <Grain opacity={0.35} />
      <div className="absolute inset-x-0 top-[74px] h-5 overflow-hidden text-center font-tomato text-[14px] leading-5 font-medium text-white">
        <div className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ transform: `translateY(-${index * 20}px)` }}>
          {INVITES.map((line, i) => (
            <p key={line} aria-hidden={i !== index}>
              {line}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

const CREATE = [
  { label: "Create curriculums", src: "/landing/v2/steps-curriculum.webp", box: [224, 32, 314, 223] },
  { label: "Creates modules\nand assignments", src: "/landing/v2/steps-modules.webp", box: [224, 32, 314, 223] },
  { label: "Host live sessions", src: "/landing/v2/steps-live.webp", box: [224, 47, 314, 173] },
  { label: "Track student progress", src: "/landing/v2/steps-student-1.webp", box: [301, 90, 180, 39] },
  { label: "Track student progress", src: "/landing/v2/steps-student-3.webp", box: [271, 70, 180, 39], extra: { src: "/landing/v2/steps-student-2.webp", box: [298, 112, 180, 39] } },
] as const;

/** Step 4: the whole workflow, one screen after another. */
export function CreateVisual() {
  const [ref, index] = useCycle(CREATE.length, 2400);
  return (
    <div
      ref={ref}
      className="relative h-[220px] overflow-hidden rounded-[6px] bg-[linear-gradient(100deg,#c9e4ee_0%,#dfe1f3_38%,#f1def0_70%,#fbe9e4_100%)]"
    >
      <span aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_70%_at_75%_100%,rgb(214_160_240/0.55),transparent_70%)]" />
      <Grain opacity={0.3} />
      {CREATE.map((state, i) => {
        const shown = i === index;
        const shots = "extra" in state ? [state, state.extra] : [state];
        return (
          <div key={i} aria-hidden={!shown} className="absolute inset-0">
            <p
              className={cn(
                "absolute top-1/2 left-[62px] w-[130px] -translate-y-1/2 font-tomato text-[12px] leading-4 font-medium whitespace-pre-line text-text-primary transition-[opacity,transform] duration-300 ease-out",
                shown ? "opacity-100" : "translate-y-[calc(-50%+8px)] opacity-0",
              )}
            >
              {state.label}
            </p>
            {shots.map((shot, s) => (
              <Image
                key={shot.src}
                src={shot.src}
                alt=""
                width={shot.box[2]}
                height={shot.box[3]}
                sizes={`${shot.box[2]}px`}
                className={cn(
                  "absolute shadow-[0_12px_30px_rgb(17_24_25/0.12)] transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                  shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
                )}
                style={{ left: shot.box[0], top: shot.box[1], width: shot.box[2], height: shot.box[3], transitionDelay: shown ? `${s * 120}ms` : "0ms" }}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}
