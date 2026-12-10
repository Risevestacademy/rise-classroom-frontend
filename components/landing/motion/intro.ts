"use client";

import { EASE_OUT, gsap, SplitText } from "./gsap";

/**
 * How long after navigation the hero intro may still start. The CSS reveals
 * the hero on its own at this point, so on a slow connection the page shows
 * straight away instead of waiting on JavaScript, and the intro is skipped.
 */
const INTRO_BUDGET_MS = 1200;

/**
 * Load sequence: the nav drops in and the headline's letters roll up out of
 * their lines one after another. The lavender highlight is drawn in from the
 * left, "LEARNING." rolls up inside it, and the box tips into its tilt with a
 * little overshoot. The subtext and buttons follow. Afterwards the highlight
 * keeps rocking gently and its word keeps changing, so the hero never sits
 * completely still. Returns a cleanup for the word cycle.
 */
export function heroIntro() {
  gsap.set("[data-intro]", { visibility: "visible" });
  if (performance.now() > INTRO_BUDGET_MS) {
    idle(gsap.timeline());
    return keywordCycle(KEYWORD_HOLD);
  }

  const chars = (selector: string) =>
    SplitText.create(selector, { type: "chars", charsClass: "hero-char" }).chars;

  const tl = gsap.timeline({ defaults: { ease: EASE_OUT, duration: 1.1 } });

  tl.from("[data-intro='nav']", { yPercent: -100, opacity: 0, duration: 1 }, 0)
    .from(
      chars("[data-intro='line']"),
      { yPercent: 115, rotation: 10, transformOrigin: "0% 100%", duration: 1.1, stagger: 0.022 },
      0.1,
    )
    .fromTo(
      "[data-intro='highlight']",
      { scaleX: 0, rotation: 0, transformOrigin: "0% 50%" },
      { scaleX: 1, rotation: 0, duration: 0.9, ease: "power4.out" },
      0.45,
    )
    .from(chars("[data-intro='highlight-text']"), { yPercent: 115, duration: 0.9, stagger: 0.035 }, 0.62)
    .to("[data-intro='highlight']", { rotation: -2.4, duration: 0.9, ease: "elastic.out(1, 0.45)" }, 1.1)
    .from("[data-intro='sub']", { y: 20, opacity: 0 }, 0.75)
    .from("[data-intro='ctas'] > *", { y: 20, scale: 0.96, opacity: 0, stagger: 0.08, clearProps: "transform,opacity" }, 0.85);

  idle(tl);
  return keywordCycle(tl.duration() + KEYWORD_HOLD);
}

/** The words the highlight cycles through, in the designer's casing. */
const KEYWORDS = ["LEARNING.", "TEACHING.", "MANAGING."];
/** Seconds each word stays up. */
const KEYWORD_HOLD = 2.4;

/**
 * The highlighted word keeps changing: its letters roll up out of the box,
 * the box stretches or shrinks to the next word, and the new letters roll up
 * into it. Holds while the hero is off screen. Returns a cleanup.
 */
function keywordCycle(delay: number) {
  const box = document.querySelector<HTMLElement>("[data-intro='highlight']");
  const text = document.querySelector<HTMLElement>("[data-intro='highlight-text']");
  if (!box || !text) return () => {};

  let index = 0;
  let onScreen = true;
  const observer = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
  observer.observe(box);

  const letters = (word: string) => {
    const chars = Array.from(word, (char) => {
      const span = document.createElement("span");
      span.className = "hero-char inline-block";
      span.textContent = char;
      return span;
    });
    text.replaceChildren(...chars);
    return chars;
  };

  const swap = () => {
    if (!onScreen || document.hidden) {
      next = gsap.delayedCall(1, swap);
      return;
    }
    index = (index + 1) % KEYWORDS.length;
    running = gsap
      .timeline({ onComplete: () => void (next = gsap.delayedCall(KEYWORD_HOLD, swap)) })
      .to(Array.from(text.children), { yPercent: -115, duration: 0.4, stagger: 0.025, ease: "power2.in" })
      .add(() => {
        const from = box.offsetWidth;
        const chars = letters(KEYWORDS[index]);
        gsap.set(chars, { yPercent: 115 });
        const to = box.offsetWidth;
        gsap.fromTo(box, { width: from }, { width: to, duration: 0.8, ease: EASE_OUT, clearProps: "width" });
        gsap.to(chars, { yPercent: 0, duration: 0.8, stagger: 0.035, ease: EASE_OUT });
      });
  };

  let running: gsap.core.Timeline | null = null;
  let next = gsap.delayedCall(delay, swap);

  return () => {
    next.kill();
    running?.kill();
    observer.disconnect();
    gsap.killTweensOf([box, ...Array.from(text.children)]);
    gsap.set(box, { clearProps: "width" });
    text.textContent = KEYWORDS[0];
  };
}

/** The highlight keeps rocking slowly around its tilt once it has landed. */
function idle(tl: gsap.core.Timeline) {
  tl.to("[data-intro='highlight']", {
    rotation: -1.2,
    duration: 2.8,
    ease: "sine.inOut",
    repeat: -1,
    yoyo: true,
  });
}
