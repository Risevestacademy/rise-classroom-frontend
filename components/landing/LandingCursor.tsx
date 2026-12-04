"use client";

import { useEffect, useRef } from "react";

import { gsap } from "@/components/landing/motion/gsap";

/*
 * A Cuberto-style follower for the landing page, on mouse-driven screens only.
 * The normal pointer stays; a small dot trails it (0.45s expo-out) and grows a
 * little over links and buttons. It inverts what's under it, so it reads dark
 * on light sections and light on the navy footer. It steps aside over fields,
 * hides when the mouse leaves the window or enters a frame, and shrinks while
 * the button is held.
 */
export function LandingCursor() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    const query = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    if (!el || !query.matches) return;

    el.dataset.on = "true";
    let shown = false;
    // quickTo retargets one running tween per axis instead of starting a new
    // tween on every mousemove, so following the mouse costs next to nothing.
    const xTo = gsap.quickTo(el, "x", { duration: 0.45, ease: "expo.out" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.45, ease: "expo.out" });

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (!shown) {
        shown = true;
        gsap.set(el, { x: e.clientX, y: e.clientY });
        el.classList.remove("-hidden");
      }
      xTo(e.clientX);
      yTo(e.clientY);
    };

    const over = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest) return;
      // The page stops hearing the mouse once it's inside a frame, so step aside
      // rather than freeze at its edge; it snaps back on the way out.
      if (target.closest("iframe")) return leave();
      const field = target.closest("input, textarea, select, [contenteditable='true']");
      const link = target.closest("a, button, [role='button'], label, summary");
      el.classList.toggle("-hidden", Boolean(field) || !shown);
      el.classList.toggle("-pointer", Boolean(link) && !field);
    };

    const down = () => el.classList.add("-active");
    const up = () => el.classList.remove("-active");
    const leave = () => {
      shown = false;
      el.classList.add("-hidden");
    };

    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("mouseover", over, { passive: true });
    window.addEventListener("mousedown", down);
    window.addEventListener("mouseup", up);
    document.documentElement.addEventListener("mouseleave", leave);

    return () => {
      delete el.dataset.on;
      window.removeEventListener("pointermove", move);
      document.removeEventListener("mouseover", over);
      window.removeEventListener("mousedown", down);
      window.removeEventListener("mouseup", up);
      document.documentElement.removeEventListener("mouseleave", leave);
    };
  }, []);

  return <div ref={root} aria-hidden className="landing-cursor-dot -hidden" />;
}
