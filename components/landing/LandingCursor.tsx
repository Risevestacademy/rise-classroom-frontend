"use client";

import { useEffect, useRef } from "react";

import { gsap } from "@/components/landing/motion/gsap";

/*
 * A Cuberto-style follower for the landing page, on mouse-driven screens only.
 * The normal pointer stays; a tiny dot trails it (0.55s expo-out) and grows a
 * little over links and buttons. It inverts what's under it, so it reads dark
 * on light sections and light on the navy footer. It steps aside over fields,
 * hides when the mouse leaves the window and shrinks while the button is held.
 */
export function LandingCursor() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    const query = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    if (!el || !query.matches) return;

    el.dataset.on = "true";
    const pos = { x: -100, y: -100 };
    let shown = false;
    const setX = gsap.quickSetter(el, "x", "px");
    const setY = gsap.quickSetter(el, "y", "px");

    const move = (e: MouseEvent) => {
      if (!shown) {
        shown = true;
        pos.x = e.clientX;
        pos.y = e.clientY;
        el.classList.remove("-hidden");
      }
      gsap.to(pos, { x: e.clientX, y: e.clientY, duration: 0.55, ease: "expo.out", overwrite: true });
    };

    const over = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest) return;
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
    const render = () => {
      setX(pos.x);
      setY(pos.y);
    };

    gsap.ticker.add(render);
    window.addEventListener("mousemove", move, { passive: true });
    document.addEventListener("mouseover", over, { passive: true });
    window.addEventListener("mousedown", down);
    window.addEventListener("mouseup", up);
    document.documentElement.addEventListener("mouseleave", leave);

    return () => {
      delete el.dataset.on;
      gsap.ticker.remove(render);
      window.removeEventListener("mousemove", move);
      document.removeEventListener("mouseover", over);
      window.removeEventListener("mousedown", down);
      window.removeEventListener("mouseup", up);
      document.documentElement.removeEventListener("mouseleave", leave);
    };
  }, []);

  return <div ref={root} aria-hidden className="landing-cursor-dot -hidden" />;
}
