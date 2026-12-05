"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { gsap, MEDIA, useGSAP } from "@/components/landing/motion/gsap";
import { cn } from "@/lib/utils";

export type Feature = {
  title: string;
  body: string;
  /** Screens shown one after another while this feature is in focus. */
  screens: { src: string; alt: string }[];
};

/** Where the reading line sits, as a share of the viewport height. */
const FOCUS_LINE = 0.5;
/** How much scroll each screen change is spread over, in viewport heights. */
const WIPE = 0.28;

const WIDE = "(min-width: 1024px)";

/** True on large screens, false on small ones, null until known (server render). */
function useWide() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => null,
  );
}

/**
 * Scroll-driven product walk-through. On large screens the preview stays put
 * while the feature list scrolls past it; whichever feature crosses the
 * middle of the screen is in focus. Every screen change is tied to the scroll:
 * the next screen wipes up over the last one, drifting up into place inside
 * its mask, while the last one sinks back. Scrolling back plays it in
 * reverse. On small screens each feature shows its own preview, which steps
 * through its screens the same way while it's on screen.
 */
export function FeaturesShowcase({ features }: { features: Feature[] }) {
  const wide = useWide();
  const root = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const [focus, setFocus] = useState({ feature: 0, progress: 0 });

  // Which feature is in focus, and how far through it the reader is.
  useEffect(() => {
    if (!wide) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const line = window.innerHeight * FOCUS_LINE;
      let feature = 0;
      items.current.forEach((item, index) => {
        if (item && item.getBoundingClientRect().top <= line) feature = index;
      });
      const rect = items.current[feature]?.getBoundingClientRect();
      if (!rect) return;
      const progress = Math.min(1, Math.max(0, (line - rect.top) / rect.height));
      setFocus((prev) =>
        prev.feature === feature && Math.abs(prev.progress - progress) < 0.01 ? prev : { feature, progress },
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [wide]);

  // The screen wipes: one scrubbed timeline per change.
  useGSAP(
    () => {
      if (!wide) return;
      const mm = gsap.matchMedia();
      // matchMedia only runs this while one of the conditions matches, so list both.
      mm.add({ motion: MEDIA.motion, reduce: MEDIA.reduce }, (context) => {
        const reduce = Boolean(context.conditions?.reduce);
        const layers = gsap.utils.toArray<HTMLElement>("[data-screen]", root.current);
        let index = 0;
        features.forEach((feature, f) => {
          const item = items.current[f];
          feature.screens.forEach((_, s) => {
            const incoming = layers[index];
            const outgoing = layers[index - 1];
            index += 1;
            if (!item || !incoming || !outgoing) return;
            // The change lands as this screen's share of the feature reaches the reading line.
            const at = () => (item.offsetHeight * s) / feature.screens.length;
            const tl = gsap.timeline({
              defaults: { ease: "none", duration: 1 },
              scrollTrigger: {
                trigger: item,
                start: () => `top+=${at() - window.innerHeight * WIPE} center`,
                end: () => `top+=${at()} center`,
                scrub: reduce ? false : 0.5,
                toggleActions: "play none none reverse",
                invalidateOnRefresh: true,
              },
            });
            tl.fromTo(incoming, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)" }, 0)
              .fromTo(incoming.firstElementChild, { yPercent: 18, scale: 1.12 }, { yPercent: 0, scale: 1 }, 0)
              .fromTo(outgoing, { yPercent: 0, scale: 1, opacity: 1 }, { yPercent: -10, scale: 0.9, opacity: 0.35 }, 0);
            if (reduce) tl.timeScale(1000);
          });
        });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [wide, features] },
  );

  return (
    <div ref={root} className="relative lg:flex lg:items-start lg:justify-between">
      <ol className="flex flex-col gap-12 lg:w-[284px] lg:gap-0">
        {features.map((feature, index) => {
          const active = focus.feature === index;
          return (
            <li
              key={feature.title}
              ref={(el) => {
                items.current[index] = el;
              }}
              // Each feature gets scroll room for every one of its screens.
              style={{ "--screens": feature.screens.length } as React.CSSProperties}
              className="lg:min-h-[calc(var(--screens)*45vh)] lg:pb-8"
            >
              <div className="relative flex flex-col gap-1 lg:sticky lg:top-[calc(50vh-30px)]">
                {/* A thin bar beside the feature in focus fills as its screens go by. */}
                <span aria-hidden className="absolute top-0 -left-4 hidden h-full w-[2px] overflow-hidden rounded-full bg-border-default lg:block">
                  <span
                    className="block h-full w-full origin-top bg-brand-950 transition-[transform,opacity] duration-300"
                    style={{
                      transform: `scaleY(${active ? Math.max(0.08, focus.progress) : 0})`,
                      opacity: active ? 1 : 0,
                    }}
                  />
                </span>
                <h3
                  className={cn(
                    "font-landing text-[16px] leading-5 font-semibold transition-colors duration-500",
                    active ? "text-black" : "lg:text-text-muted",
                  )}
                >
                  {feature.title}
                </h3>
                <p
                  className={cn(
                    "font-work text-[13px] leading-[18px] transition-colors duration-500",
                    active ? "text-text-secondary" : "text-text-secondary lg:text-text-muted",
                  )}
                >
                  {feature.body}
                </p>
              </div>
              <MobilePreview feature={feature} load={wide === false} />
            </li>
          );
        })}
      </ol>

      {/* The preview sits flush with the grid's right line, as in the design. */}
      <div data-reveal="frame" className="hidden lg:sticky lg:top-[calc(50vh-234px)] lg:-mr-10 lg:block lg:w-[511px]">
        <div className="relative aspect-[511/468] w-full overflow-hidden bg-brand-100">
          {features.flatMap((feature, f) =>
            feature.screens.map((screen, s) => (
              <div
                key={`${f}-${s}`}
                data-screen
                // Later screens stack on top; each starts hidden below its mask.
                style={f + s > 0 ? { clipPath: "inset(100% 0% 0% 0%)" } : undefined}
                className="absolute inset-0 overflow-hidden will-change-transform"
              >
                <div className="absolute inset-0 will-change-transform">
                  {wide && <Image src={screen.src} alt={screen.alt} fill sizes="511px" className="object-cover" />}
                </div>
              </div>
            )),
          )}
        </div>
      </div>
    </div>
  );
}

/** Small screens: the feature's own preview, wiping through its screens while visible. */
function MobilePreview({ feature, load }: { feature: Feature; load: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState(0);
  const count = feature.screens.length;

  useEffect(() => {
    const el = ref.current;
    if (!el || !load || count < 2) return;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry.isIntersecting && !window.matchMedia(MEDIA.reduce).matches) {
        timer = window.setInterval(() => setScreen((i) => (i + 1) % count), 2800);
      }
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [count, load]);

  const previous = (screen - 1 + count) % count;
  return (
    <div ref={ref} className="relative mt-4 aspect-[511/468] w-full overflow-hidden rounded-[12px] bg-brand-100 lg:hidden">
      {load &&
        feature.screens.map((s, index) => {
          const shown = index === screen;
          const behind = !shown && index === previous;
          return (
            <div
              key={s.src}
              aria-hidden={!shown}
              className={cn(
                "absolute inset-0 overflow-hidden transition-[scale,translate,opacity] duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)]",
                // The keyframes restart each time a screen comes up, even with only two.
                shown && "z-2 animate-[landing-wipe_900ms_cubic-bezier(0.65,0,0.35,1)_both]",
                behind && "z-1 -translate-y-[10%] scale-90 opacity-35",
                !shown && !behind && "opacity-0",
              )}
            >
              <Image
                src={s.src}
                alt={shown ? s.alt : ""}
                fill
                sizes="100vw"
                className={cn("object-cover", shown && "animate-[landing-wipe-image_900ms_cubic-bezier(0.65,0,0.35,1)_both]")}
              />
            </div>
          );
        })}
    </div>
  );
}
