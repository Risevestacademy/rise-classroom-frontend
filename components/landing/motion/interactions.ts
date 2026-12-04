"use client";

import { gsap, ScrollTrigger } from "./gsap";

const all = <T extends Element = HTMLElement>(
  selector: string,
  scope?: Element
) => gsap.utils.toArray<T>(selector, scope);

type Cleanup = () => void;

/** Adds pointer listeners and returns one function that removes them all. */
function listen(
  entries: [Element | Document, string, EventListener][]
): Cleanup {
  entries.forEach(([target, type, fn]) => target.addEventListener(type, fn));
  return () =>
    entries.forEach(([target, type, fn]) =>
      target.removeEventListener(type, fn)
    );
}

const combine =
  (cleanups: Cleanup[]): Cleanup =>
  () =>
    cleanups.forEach((cleanup) => cleanup());

/**
 * The hero headline turns slightly towards the mouse, like a card held up to
 * the light, and drifts a few pixels with it.
 */
export function heroTilt(): Cleanup {
  const hero = document.querySelector<HTMLElement>("#top");
  const title = hero?.querySelector<HTMLElement>("[data-hero-tilt]");
  if (!hero || !title) return () => {};
  gsap.set(title, { transformPerspective: 900 });
  const to = (prop: string) => gsap.quickTo(title, prop, { duration: 1.2, ease: "power3.out" });
  const rotateX = to("rotationX");
  const rotateY = to("rotationY");
  const x = to("x");
  const y = to("y");
  return listen([
    [
      hero,
      "pointermove",
      ((event: PointerEvent) => {
        const rect = hero.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width - 0.5;
        const py = (event.clientY - rect.top) / rect.height - 0.5;
        rotateY(px * 8);
        rotateX(-py * 8);
        x(px * 14);
        y(py * 10);
      }) as EventListener,
    ],
    [
      hero,
      "pointerleave",
      () => {
        rotateX(0);
        rotateY(0);
        x(0);
        y(0);
      },
    ],
  ]);
}

/**
 * The nav's highlight pill marks the section you're reading, gliding from
 * link to link as you scroll between sections. Hovering a link borrows it;
 * leaving the links sends it back to the current section (or fades it out
 * between sections that have no link).
 */
export function navPill(): Cleanup {
  const list = document.querySelector<HTMLElement>("[data-nav-links]");
  const pill = list?.querySelector<HTMLElement>("[data-nav-pill]");
  if (!list || !pill) return () => {};
  const links = all(":scope > li > a, :scope > li > button", list);
  let current: HTMLElement | null = null;
  let hovering = false;

  const glide = (link: HTMLElement | null) => {
    if (!link) {
      gsap.to(pill, { opacity: 0, scale: 0.92, duration: 0.3, overwrite: "auto" });
      return;
    }
    const first = gsap.getProperty(pill, "opacity") === 0;
    gsap.to(pill, {
      x: (link.parentElement as HTMLElement).offsetLeft,
      width: link.offsetWidth,
      duration: first ? 0 : 0.55,
      ease: "expo.out",
      overwrite: "auto",
    });
    if (first) gsap.fromTo(pill, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.3 });
  };

  const spies = links.flatMap((link) => {
    const id = link.dataset.section ?? link.getAttribute("href")?.split("#")[1];
    const section = id ? document.getElementById(id) : null;
    if (!section) return [];
    return ScrollTrigger.create({
      trigger: section,
      start: "top center",
      end: "bottom center",
      onToggle: (self) => {
        if (self.isActive) current = link;
        else if (current === link) current = null;
        if (!hovering) glide(current);
      },
    });
  });

  return combine([
    ...links.map((link) =>
      listen([
        [
          link,
          "pointerenter",
          () => {
            hovering = true;
            glide(link);
          },
        ],
      ])
    ),
    listen([
      [
        list,
        "pointerleave",
        () => {
          hovering = false;
          glide(current);
        },
      ],
    ]),
    () => spies.forEach((spy) => spy.kill()),
  ]);
}

/**
 * The value columns light up with a soft gradient on hover. It spreads out
 * from where the pointer came in, like ink in water, while the colour settles
 * from slightly zoomed in; on leave it gathers back towards where the pointer
 * left and fades.
 */
export function valueGlow(): Cleanup {
  return combine(
    all("[data-value]").map((item) => {
      const glow = item.querySelector<HTMLElement>("[data-value-glow]");
      const image = glow?.firstElementChild;
      if (!glow || !image) return () => {};
      const at = (event: PointerEvent) => {
        const rect = glow.getBoundingClientRect();
        return `${event.clientX - rect.left}px ${event.clientY - rect.top}px`;
      };
      gsap.set(glow, { clipPath: "circle(0% at 50% 50%)", opacity: 0 });

      return listen([
        [
          item,
          "pointerenter",
          ((event: PointerEvent) => {
            const from = at(event);
            gsap.fromTo(
              glow,
              { clipPath: `circle(0% at ${from})`, opacity: 1 },
              { clipPath: `circle(150% at ${from})`, duration: 1.1, ease: "power3.out", overwrite: true }
            );
            gsap.fromTo(image, { scale: 1.25 }, { scale: 1, duration: 1.6, ease: "expo.out", overwrite: true });
          }) as EventListener,
        ],
        [
          item,
          "pointerleave",
          ((event: PointerEvent) => {
            gsap.to(glow, {
              clipPath: `circle(0% at ${at(event)})`,
              opacity: 0,
              duration: 0.8,
              ease: "power3.inOut",
              overwrite: true,
            });
          }) as EventListener,
        ],
      ]);
    })
  );
}
