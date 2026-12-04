"use client";

import { EASE_OUT, gsap, ScrollTrigger, SplitText } from "./gsap";

const all = <T extends Element = HTMLElement>(
  selector: string,
  scope?: Element
) => gsap.utils.toArray<T>(selector, scope);

const one = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector);

const STROKES = "[data-stroke] path";

/** Slowly draws in any hand-drawn strokes inside `scope`, if it has some. */
function drawStrokes(tl: gsap.core.Timeline, scope: Element, position: number) {
  const paths = scope.querySelectorAll(STROKES);
  if (paths.length) {
    tl.fromTo(
      paths,
      { drawSVG: "0%" },
      { drawSVG: "100%", duration: 2.4, ease: "power1.inOut" },
      position
    );
  }
  return tl;
}

/**
 * Hides the nav while scrolling down and brings it back when scrolling up
 * (unless `followScroll` is off). It always stays out of the way while the
 * product tabs are stuck to the top, and once the footer is showing.
 */
export function navAutoHide({ followScroll = true } = {}) {
  const header = one("[data-landing-nav]");
  if (!header) return;

  let scrollingDown = false;
  let tabsStuck = false;
  let tourPinned = false;
  let footerShowing = false;
  let hidden = false;

  const update = () => {
    const shouldHide = scrollingDown || tabsStuck || tourPinned || footerShowing;
    if (shouldHide === hidden) return;
    hidden = shouldHide;
    gsap.to(header, {
      yPercent: hidden ? -100 : 0,
      duration: followScroll ? 0.6 : 0,
      ease: EASE_OUT,
      overwrite: "auto",
    });
  };

  if (followScroll) {
    ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (self) => {
        scrollingDown = self.direction === 1 && self.scroll() > 400;
        update();
      },
    });
  }

  // The tab bar is sticky, so measure from the dashboard below it instead:
  // the bar sticks about when the dashboard top passes 100px.
  const tabs = one("[data-hero-tabs]");
  const dashboard = one("[data-hero-dashboard]");
  if (tabs && dashboard) {
    ScrollTrigger.create({
      trigger: dashboard,
      start: "top 100px",
      end: "bottom 100px",
      onToggle: (self) => {
        tabsStuck = self.isActive;
        tabs.dataset.stuck = String(self.isActive);
        update();
      },
    });
  }

  // The product tour and the showcase pin a device to the full screen, so
  // keep out of their way.
  const tour = one("[data-tour-track], [data-nav-away]");
  if (tour) {
    ScrollTrigger.create({
      trigger: tour,
      start: "top 20%",
      end: "bottom bottom",
      onToggle: (self) => {
        tourPinned = self.isActive;
        update();
      },
    });
  }

  const main = one("[data-landing-main]");
  if (main) {
    ScrollTrigger.create({
      trigger: main,
      start: "bottom 90%",
      end: "max",
      onToggle: (self) => {
        footerShowing = self.isActive;
        update();
      },
    });
  }
}

/** Flags the nav once the page has scrolled so CSS can compact and frost it. */
export function navScrolledState() {
  const header = one("[data-landing-nav]");
  if (!header) return;

  ScrollTrigger.create({
    start: 80,
    end: "max",
    onToggle: (self) => {
      header.dataset.scrolled = String(self.isActive);
    },
  });
}

/**
 * Scroll reveals driven by data attributes:
 * - data-reveal="lines" | "words": masked rise, then any hand-drawn stroke draws in
 * - data-reveal="chars": letters flip up one by one
 * - data-reveal="fill": words brighten in step with the scroll
 * - data-reveal="scramble": text decodes from random letters
 * - data-reveal="up": rises out of a mask
 * - data-reveal="frame": wipes open from the bottom, its contents settling from a zoom
 * (data-reveal-group is handled by revealGroups.)
 */
export function scrollReveals() {
  all("[data-reveal='lines'], [data-reveal='words']").forEach((el) => {
    const type = el.dataset.reveal as "lines" | "words";
    revealOnEnter(el, {
      type,
      mask: type,
      linesClass: "split-line",
      wordsClass: "split-word",
      // Keep circled words whole so the stroke stays with them on any line.
      ignore: "[data-hand-drawn]",
      build: (self) =>
        drawStrokes(
          gsap
            .timeline({ paused: true })
            // Each line rises out of its mask and tips level as it lands.
            .from(self[type], {
              yPercent: 115,
              rotation: 4,
              transformOrigin: "0% 0%",
              duration: 1.3,
              ease: EASE_OUT,
              stagger: type === "lines" ? 0.1 : 0.05,
            }),
          el,
          0.9
        ),
    });
  });

  all("[data-reveal='chars']").forEach((el) => {
    gsap.set(el, { perspective: 600 });
    revealOnEnter(el, {
      type: "words,chars",
      build: (self) =>
        gsap.from(self.chars, {
          paused: true,
          rotateX: -90,
          yPercent: 40,
          opacity: 0,
          transformOrigin: "50% 100%",
          duration: 1,
          ease: EASE_OUT,
          stagger: 0.025,
        }),
    });
  });

  all("[data-reveal='fill']").forEach((el) => {
    SplitText.create(el, {
      type: "words",
      autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.words, {
          opacity: 0.15,
          stagger: 0.1,
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top 85%",
            end: "top 45%",
            scrub: true,
          },
        }),
    });
  });

  all("[data-reveal='scramble']").forEach((el) => {
    gsap
      .timeline({
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
      })
      .from(el, { opacity: 0, duration: 0.3 })
      .to(
        el,
        {
          duration: 1.4,
          scrambleText: {
            text: el.textContent ?? "",
            chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
            revealDelay: 0.3,
            speed: 0.5,
          },
        },
        0
      );
  });

  all("[data-reveal='up']").forEach((el) => {
    gsap.fromTo(el, ...wipeUp({ scrollTrigger: { trigger: el, start: "top 88%", once: true } }));
  });

  // A frame wipes open from the bottom while what's inside settles from a zoom.
  all("[data-reveal='frame']").forEach((el) => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 85%", once: true } });
    tl.fromTo(
      el,
      { clipPath: "inset(100% 0% 0% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 1.4, ease: "power4.inOut", clearProps: "clipPath" },
    );
    if (el.firstElementChild) {
      tl.fromTo(el.firstElementChild, { scale: 1.18 }, { scale: 1, duration: 1.8, ease: EASE_OUT, clearProps: "scale" }, 0.1);
    }
  });
}

/**
 * Splits `el` and plays the animation `build` makes once it scrolls into view.
 * The trigger lives outside the split: SplitText re-splits on resize and font
 * swaps, and a trigger created (or killed by `once`) inside that callback can
 * land in the middle of ScrollTrigger's refresh and corrupt every position on
 * the page. Re-splits after the reveal just jump to the end.
 */
function revealOnEnter(
  el: HTMLElement,
  { build, ...split }: SplitText.Vars & { build: (self: SplitText) => gsap.core.Animation }
) {
  let played = false;
  let anim: gsap.core.Animation | undefined;
  SplitText.create(el, {
    ...split,
    autoSplit: true,
    onSplit: (self) => {
      anim = build(self);
      if (played) anim.progress(1);
      return anim;
    },
  });
  ScrollTrigger.create({
    trigger: el,
    start: "top 85%",
    onEnter: () => {
      if (played) return;
      played = true;
      anim?.play();
    },
  });
}

/**
 * Rises out of an invisible floor: the element slides up while a mask opens
 * from its bottom edge, so it seems to come up from behind the line below.
 */
function wipeUp(vars: gsap.TweenVars = {}): [gsap.TweenVars, gsap.TweenVars] {
  return [
    { y: 70, clipPath: "inset(100% 0% 0% 0%)" },
    {
      y: 0,
      clipPath: "inset(0% 0% 0% 0%)",
      duration: 1.3,
      ease: "power4.out",
      // Let shadows and hover lifts show again once it has landed.
      clearProps: "clipPath,transform",
      ...vars,
    },
  ];
}

/**
 * Staggered rise-from-a-mask for data-reveal-group / data-reveal-item. On mobile
 * the items stack far apart, so each one gets its own trigger instead of the
 * whole group firing at once (which would finish the lower items off-screen).
 */
export function revealGroups({ perItem }: { perItem: boolean }) {
  all("[data-reveal-group]").forEach((group) => {
    const items = all("[data-reveal-item]", group);
    if (perItem) {
      items.forEach((item) =>
        gsap.fromTo(item, ...wipeUp({ scrollTrigger: { trigger: item, start: "top 90%", once: true } })),
      );
      return;
    }
    gsap.fromTo(
      items,
      ...wipeUp({ stagger: 0.12, scrollTrigger: { trigger: group, start: "top 85%", once: true } }),
    );
  });
}

/**
 * Endless keyword strip. Scrolling speeds it up in the scroll direction, then
 * it eases back to its idle drift.
 */
export function keywordMarquee() {
  const track = one("[data-marquee-track]");
  if (!track) return;

  const loop = gsap
    .timeline({ repeat: -1 })
    .to(track, { xPercent: -50, duration: 40, ease: "none" }, 0);
  // Start deep into the loop so it can run backwards without hitting zero.
  loop.totalTime(loop.duration() * 1000);

  ScrollTrigger.create({
    start: 0,
    end: "max",
    onUpdate: (self) => {
      const boost = 1 + Math.min(Math.abs(self.getVelocity()) / 250, 8);
      loop.timeScale(self.direction * boost);
      gsap.to(loop, {
        timeScale: self.direction,
        duration: 1.2,
        ease: "power3.out",
        overwrite: true,
      });
    },
  });
}

/** The grid's hairlines draw themselves in as each row arrives. */
export function gridLines() {
  all("[data-grid-row]").forEach((row) => {
    const lines = all("[data-grid-line]", row);
    gsap.from(lines, {
      scaleX: (_, el: HTMLElement) => (el.dataset.gridLine === "x" ? 0 : 1),
      scaleY: (_, el: HTMLElement) => (el.dataset.gridLine === "y" ? 0 : 1),
      duration: 1.4,
      ease: "power3.inOut",
      scrollTrigger: { trigger: row, start: "top 92%", once: true },
    });
  });
}

/** The value icons draw their own strokes once they're on screen. */
export function valueIcons() {
  all("[data-value]").forEach((item) => {
    const paths = item.querySelectorAll(STROKES);
    if (!paths.length) return;
    gsap.fromTo(
      paths,
      { drawSVG: "0%" },
      {
        drawSVG: "100%",
        duration: 1.6,
        ease: "power2.inOut",
        stagger: 0.12,
        scrollTrigger: { trigger: item, start: "top 85%", once: true },
      },
    );
  });
}

/**
 * Leaving the hero: its words sink back and fade under the product screen
 * that rises over them, so the two sections hand over instead of just
 * scrolling past each other.
 */
export function heroExit() {
  const content = one("[data-hero-content]");
  if (!content) return;
  gsap.to(content, {
    yPercent: 35,
    scale: 0.92,
    opacity: 0.15,
    ease: "none",
    scrollTrigger: { trigger: content, start: "top 20%", end: "bottom top", scrub: true },
  });
}

/** The product screen rises and settles as the showcase scrolls in. */
export function showcaseRise() {
  const showcase = one("[data-showcase]");
  if (!showcase) return;
  gsap.fromTo(
    showcase,
    { y: 90, scale: 0.94, transformPerspective: 1400, rotateX: 10 },
    {
      y: 0,
      scale: 1,
      rotateX: 0,
      ease: "none",
      scrollTrigger: { trigger: showcase, start: "top bottom", end: "top 25%", scrub: true },
    },
  );
}

/**
 * Evening falls into the footer: a light wash over its navy fades out as it
 * arrives, while the app card's phone and ribbon rise into place.
 */
export function footerDusk() {
  const footer = one("[data-landing-footer]");
  if (!footer) return;
  const scrub = { trigger: footer, start: "top bottom", end: "top 25%", scrub: true };
  const dusk = one("[data-footer-dusk]");
  if (dusk) gsap.fromTo(dusk, { opacity: 0.9 }, { opacity: 0, ease: "power1.in", scrollTrigger: scrub });
  const phone = one("[data-app-phone]");
  if (phone) gsap.from(phone, { yPercent: 28, rotate: 4, ease: "none", scrollTrigger: scrub });
  const ribbon = one("[data-ribbon]");
  if (ribbon) gsap.from(ribbon, { clipPath: "inset(0 100% 0 0)", ease: "none", scrollTrigger: { ...scrub, end: "top top" } });
}

