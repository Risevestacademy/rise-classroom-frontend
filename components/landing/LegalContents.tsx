"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

type LegalSection = { id: string; title: string };

/* How far below the top of the screen a section's heading has to pass before
   it counts as the one being read. Clears the nav with some room to spare. */
const activeLine = 140;

/* The sticky contents list beside a legal page. It highlights the section
   being read and jumps to a section on click (Lenis smooths the jump). A list
   taller than the screen scrolls on its own, keeping the current section in
   view. */
export function LegalContents({ sections }: { sections: LegalSection[] }) {
  const [activeId, setActiveId] = useState(sections[0]?.id);
  const navRef = useRef<HTMLElement>(null);

  // Scroll only the list (scrollIntoView would move the page too), so the
  // current section sits about a third of the way down it.
  useEffect(() => {
    const nav = navRef.current;
    const link = nav?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!nav || !link || nav.scrollHeight <= nav.clientHeight) return;
    const top = link.offsetTop - nav.clientHeight / 3;
    nav.scrollTo({
      top: Math.max(0, top),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [activeId]);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      let current = sections[0]?.id;
      for (const section of sections) {
        const element = document.getElementById(section.id);
        if (element && element.getBoundingClientRect().top <= activeLine) {
          current = section.id;
        }
      }
      /* At the very bottom the last sections can't scroll up to the line, so
         the last one wins once there's nothing left to scroll. */
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      if (atBottom) current = sections[sections.length - 1]?.id;
      setActiveId(current);
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  return (
    // data-lenis-prevent lets the wheel scroll the list instead of the page.
    // The screen less the sticky top-24 offset above it (192px in this theme) and a gap.
    <nav
      ref={navRef}
      aria-label="On this page"
      data-lenis-prevent
      className="relative max-h-[calc(100svh_-_var(--spacing-24)_-_24px)] overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex flex-col">
        {sections.map((section) => {
          const active = section.id === activeId;
          return (
            <li key={section.id} className="border-t border-neutral-200">
              <a
                href={`#${section.id}`}
                aria-current={active ? "location" : undefined}
                className={cn(
                  "block px-3 py-3.5 font-work text-[14px] leading-5 tracking-[-0.01em] transition-colors hover:text-text-primary",
                  active ? "text-text-primary" : "text-text-secondary",
                )}
              >
                {section.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
