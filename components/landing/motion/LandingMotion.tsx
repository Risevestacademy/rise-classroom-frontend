"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

import { gsap, MEDIA, ScrollTrigger, useGSAP } from "./gsap";
import { flowButtons, heroTilt, magneticButtons, navPill, valueGlow } from "./interactions";
import { heroIntro } from "./intro";
import {
  footerDusk,
  gridLines,
  heroExit,
  keywordMarquee,
  navAutoHide,
  navScrolledState,
  revealGroups,
  scrollReveals,
  showcaseRise,
  valueIcons,
} from "./scroll";

/**
 * Wires up smooth scrolling and every landing page animation. Sections only
 * carry data attributes; all motion lives here so the sections can stay
 * server components.
 */
/* Pages that reuse the landing nav and footer (like the privacy policy) pass
   sections={false}: they keep the smooth scrolling, nav and footer motion but
   skip the hero intro and the home page's section animations. */
export function LandingMotion({ sections = true }: { sections?: boolean }) {
  useEffect(() => {
    if (window.matchMedia(MEDIA.reduce).matches) return;

    // lerp 0.15 follows the wheel closely: smooth, but not floaty. Anchor
    // jumps respect the scroll-padding-top set in globals.css.
    const lenis = new Lenis({ lerp: 0.15, anchors: true });
    lenis.on("scroll", ScrollTrigger.update);

    // Drive Lenis from GSAP's ticker so scroll-linked tweens stay in sync.
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, []);

  useGSAP(() => {
    navScrolledState();

    const mm = gsap.matchMedia();

    if (!sections) {
      mm.add(MEDIA.motion, () => navAutoHide());
      mm.add(MEDIA.reduce, () => navAutoHide({ followScroll: false }));
      mm.add(MEDIA.finePointer, () => {
        const cleanups = [magneticButtons(), flowButtons(), navPill()];
        return () => cleanups.forEach((cleanup) => cleanup());
      });
      return;
    }

    mm.add(MEDIA.motion, (context) => {
      heroIntro();
      navAutoHide();
      // Split text only once the fonts are in: a late font forces a re-split,
      // and re-splitting while ScrollTrigger is measuring breaks its refresh.
      const reveals = context.add("reveals", () => {
        scrollReveals();
        ScrollTrigger.refresh();
      }) as () => void;
      document.fonts.ready.then(() => reveals());
      gridLines();
      valueIcons();
      keywordMarquee();
      heroExit();
      showcaseRise();
      footerDusk();
    });

    // Without motion the nav still gets out of the way, just instantly.
    mm.add(MEDIA.reduce, () => navAutoHide({ followScroll: false }));

    mm.add(MEDIA.desktop, () => revealGroups({ perItem: false }));
    mm.add(MEDIA.mobile, () => revealGroups({ perItem: true }));

    mm.add(MEDIA.finePointer, () => {
      const cleanups = [heroTilt(), magneticButtons(), flowButtons(), navPill(), valueGlow()];
      return () => cleanups.forEach((cleanup) => cleanup());
    });
  });

  return null;
}
