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
 * keeps rocking gently, so the hero never sits completely still.
 */
export function heroIntro() {
  gsap.set("[data-intro]", { visibility: "visible" });
  if (performance.now() > INTRO_BUDGET_MS) {
    idle(gsap.timeline());
    return;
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
    .from("[data-intro='ctas'] > *", { y: 20, scale: 0.96, opacity: 0, stagger: 0.08 }, 0.85);

  idle(tl);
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
