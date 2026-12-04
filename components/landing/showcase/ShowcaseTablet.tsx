"use client";

import * as React from "react";

import { DEMO_ROLES, type DemoRole, ROLE_MESSAGE, SCREEN } from "@/components/landing/showcase/demo/protocol";
import { cn } from "@/lib/utils";

const DEMO_PATH = "/showcase/demo";

/**
 * A tablet running the real app, signed in as whichever role the visitor
 * picks. The app lives in a frame laid out at tablet size and scaled to fit,
 * so its own breakpoints, menus and dialogs behave as they would on the device.
 */
export function ShowcaseTablet() {
  const [role, setRole] = React.useState<DemoRole>("admin");
  const frame = React.useRef<HTMLIFrameElement>(null);
  const screen = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(0);
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    const element = screen.current;
    if (!element) return;
    setScale(element.getBoundingClientRect().width / SCREEN.width);
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / SCREEN.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const pick = (next: DemoRole) => {
    setRole(next);
    frame.current?.contentWindow?.postMessage({ type: ROLE_MESSAGE, role: next }, window.location.origin);
  };

  return (
    <div className="flex flex-col items-center gap-8 rounded-[16px] bg-[#f8fafa] px-4 pt-8 pb-10 shadow-[0_0_5px_rgb(0_0_0/0.25)] sm:px-8 lg:px-12 lg:pb-12">
      <RoleTabs role={role} onPick={pick} />

      {/* The device: an aluminium edge around a black bezel, camera on the long side. */}
      <div className="relative w-full max-w-[860px] rounded-[30px] bg-gradient-to-b from-[#d9dbe0] via-[#c4c7cd] to-[#aeb2b9] p-[3px] shadow-[0_40px_80px_-24px_rgb(16_22_79/0.45),0_12px_24px_-12px_rgb(16_22_79/0.3)] sm:rounded-[38px]">
        <div className="relative rounded-[27px] bg-[#0d0e10] p-[10px] sm:rounded-[35px] sm:p-[18px]">
          <span aria-hidden className="absolute top-[4px] left-1/2 size-[5px] -translate-x-1/2 rounded-full bg-[#1f2228] ring-1 ring-[#2c3038] sm:top-[7px] sm:size-[6px]" />
          <div
            ref={screen}
            className="relative overflow-hidden rounded-[12px] bg-neutral-50 sm:rounded-[16px]"
            style={{ aspectRatio: `${SCREEN.width} / ${SCREEN.height}` }}
          >
            {scale > 0 && (
              <iframe
                ref={frame}
                src={`${DEMO_PATH}?role=admin`}
                title="Rise Classroom, signed in as the selected role"
                onLoad={(event) => {
                  // Never let the frame wander into the real app (it would ask to sign in).
                  const view = event.currentTarget.contentWindow;
                  if (view && view.location.pathname !== DEMO_PATH) {
                    view.location.replace(`${DEMO_PATH}?role=${role}`);
                    return;
                  }
                  setLoaded(true);
                }}
                className="absolute top-0 left-0 origin-top-left border-0"
                style={{ width: SCREEN.width, height: SCREEN.height, transform: `scale(${scale})` }}
              />
            )}
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral-50 transition-opacity duration-500",
                loaded ? "opacity-0" : "opacity-100",
              )}
            >
              <span className="size-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-900" />
            </div>
            {/* Glass: a faint sheen across the screen. */}
            <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.07] via-transparent to-transparent" />
          </div>
        </div>
      </div>
    </div>
  );
}

function RoleTabs({ role, onPick }: { role: DemoRole; onPick: (role: DemoRole) => void }) {
  return (
    <div
      role="tablist"
      aria-label="Sign in as"
      className="relative flex items-center gap-1 rounded-[12px] bg-[#f1f4f4] p-1 shadow-[0_1px_3px_rgb(0_0_0/0.15)]"
    >
      {DEMO_ROLES.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={role === item.value}
          onClick={() => onPick(item.value)}
          className={cn(
            "h-8 rounded-[8px] px-3 text-[14px] leading-5 transition-[background-color,color,box-shadow] duration-300",
            role === item.value
              ? "bg-white text-text-primary shadow-[0_1px_2px_rgb(0_0_0/0.08)]"
              : "text-text-secondary hover:text-text-primary",
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
