"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const SCREENS = [
  { label: "Analytics", src: "/landing/analytics-mockup.webp", alt: "The Rise Classroom analytics dashboard" },
  { label: "Learning", src: "/landing/v2/showcase-learning.webp", alt: "A curriculum's modules in Rise Classroom" },
  { label: "Calender", src: "/landing/calendar-mockup.webp", alt: "The Rise Classroom calendar" },
] as const;

/** How long each screen stays up while playing. */
const DWELL_MS = 6000;

/**
 * Analytics, Learning and Calendar screens that move on by themselves while
 * the showcase is on screen. The active tab fills up as its time runs out;
 * the play button pauses and resumes, and picking a tab restarts its time.
 */
export function ShowcaseTabs() {
  const [active, setActive] = useState(1); // The design opens on Learning.
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const still = useRef(false);

  useEffect(() => {
    still.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still.current) setPlaying(false);
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 });
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  // Slide the white pill under the active tab.
  useEffect(() => {
    const tab = tabs.current[active];
    const el = pill.current;
    if (!tab || !el) return;
    el.style.width = `${tab.offsetWidth}px`;
    el.style.transform = `translateX(${tab.offsetLeft}px)`;
  }, [active]);

  // Run the active tab's timer: a CSS transition fills the bar and its end moves on.
  useEffect(() => {
    const bar = fill.current;
    if (!bar) return;
    bar.style.transition = "none";
    bar.style.transform = "scaleX(0)";
    if (!playing || !inView) return;
    void bar.offsetWidth; // restart the transition from zero
    bar.style.transition = `transform ${DWELL_MS}ms linear`;
    bar.style.transform = "scaleX(1)";
    const timer = window.setTimeout(() => setActive((i) => (i + 1) % SCREENS.length), DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [active, playing, inView]);

  return (
    <div ref={root} className="flex w-full flex-col items-center gap-6">
      <div
        role="tablist"
        aria-label="Product screens"
        className="relative flex items-center gap-2 rounded-full border border-border-strong bg-white p-1 font-tomato shadow-[0_8px_30px_rgb(8_13_56/0.25)]"
      >
        <span
          ref={pill}
          aria-hidden
          className="absolute top-1 left-0 h-10 overflow-hidden rounded-full bg-brand-50 transition-[transform,width] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        >
          <span ref={fill} className="absolute inset-0 origin-left bg-brand-100/70" />
        </span>
        {SCREENS.map((screen, index) => (
          <button
            key={screen.label}
            ref={(el) => {
              tabs.current[index] = el;
            }}
            type="button"
            role="tab"
            id={`showcase-tab-${index}`}
            aria-selected={active === index}
            aria-controls="showcase-screen"
            onClick={() => setActive(index)}
            className={cn(
              "relative h-10 rounded-full px-4 text-[14px] leading-5 font-medium transition-colors duration-300",
              active === index ? "text-brand-950" : "text-text-secondary hover:text-text-primary",
            )}
          >
            {screen.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause the screens" : "Play the screens"}
          aria-pressed={playing}
          className="relative flex size-10 items-center justify-center rounded-full bg-white text-text-primary transition-colors hover:bg-brand-50"
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
      </div>

      <div
        id="showcase-screen"
        role="tabpanel"
        aria-labelledby={`showcase-tab-${active}`}
       
        className="relative aspect-[923/656] w-full overflow-hidden rounded-[8px] bg-white shadow-[0_40px_80px_rgb(3_4_12/0.45)]"
      >
        {SCREENS.map((screen, index) => (
          <Image
            key={screen.label}
            src={screen.src}
            alt={active === index ? screen.alt : ""}
            aria-hidden={active !== index}
            fill
            sizes="(min-width: 1024px) 923px, 100vw"
            className={cn(
              "object-cover object-top transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
              active === index ? "scale-100 opacity-100" : "scale-[1.02] opacity-0",
            )}
          />
        ))}
      </div>
    </div>
  );
}

function PlayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <circle cx="9" cy="9" r="7.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M7.5 6.4v5.2c0 .4.4.6.7.4l3.9-2.6a.5.5 0 0 0 0-.8L8.2 6c-.3-.2-.7 0-.7.4Z" fill="currentColor" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <circle cx="9" cy="9" r="7.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M7.25 6.5v5M10.75 6.5v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
