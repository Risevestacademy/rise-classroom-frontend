"use client";

import * as React from "react";
import { BatteryFull, ChevronLeft, ChevronRight, Copy, Ellipsis, Lock, PanelLeft, Plus, RotateCw, Share, Wifi } from "lucide-react";

import { DEMO_ROLES, type DemoRole, EDGE_MESSAGE, ROLE_MESSAGE } from "@/components/landing/showcase/demo/protocol";
import { cn } from "@/lib/utils";

const DEMO_PATH = "/showcase/demo";
const URL_TEXT = "riseclassroom.com";

type Kind = "tablet" | "phone";

/**
 * Each device is drawn in points, then scaled as one piece, so the bezel,
 * browser bars and app keep their proportions at any size.
 * `top`/`bottom` are the browser bars above and below the page.
 */
const DEVICES = {
  tablet: { bezel: 16, edge: 3, radius: 38, screenRadius: 22, top: 70, bottom: 0 },
  phone: { bezel: 11, edge: 3, radius: 64, screenRadius: 52, top: 54, bottom: 82 },
} as const;

/** Room left round the device for the buttons standing off its edge. */
const BUTTON_ROOM = 6;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

type Fit = { kind: Kind; scale: number; screen: { width: number; height: number } };

/**
 * Fills the space it's given. Rather than shrinking one fixed screen until
 * it's unreadable, the screen takes the space's shape (within what a real
 * device could look like) and is never drawn much below 3/4 size; the app
 * reflows to the screen it gets, as it would on the device.
 */
function fitDevice(width: number, height: number): Fit {
  const kind: Kind = width < 600 ? "phone" : "tablet";
  const frame = 2 * (DEVICES[kind].bezel + DEVICES[kind].edge);
  const w = width - 2 * BUTTON_ROOM;
  const h = height - 2 * BUTTON_ROOM;
  let screen;
  if (kind === "tablet") {
    const target = clamp(h / (834 + frame), 0.75, 1);
    const screenHeight = clamp(h / target - frame, 440, 1024);
    const screenWidth = clamp(Math.min(w / target - frame, screenHeight * 2.3), screenHeight * 1.3, 1366);
    screen = { width: Math.round(screenWidth), height: Math.round(screenHeight) };
  } else {
    const target = clamp(w / (393 + frame), 0.8, 1);
    screen = {
      width: Math.round(clamp(w / target - frame, 340, 430)),
      height: Math.round(clamp(h / target - frame, 560, 932)),
    };
  }
  const scale = Math.min(w / (screen.width + frame), h / (screen.height + frame));
  return { kind, scale: Math.max(scale, 0.1), screen };
}

/** A mouse has to settle on the device before it takes over the wheel. */
const SETTLE_MS = 250;
const SETTLE_DISTANCE = 6;

/**
 * The real app, signed in as whichever role the visitor picks, on an iPad
 * (or an iPhone on phones). The tabs and device pin under the nav and fill
 * the screen; the section holds still for a moment before scrolling on, so
 * it's hard to scroll past by accident.
 */
export function ShowcaseDevice() {
  const [role, setRole] = React.useState<DemoRole>("admin");
  const frame = React.useRef<HTMLIFrameElement>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const [fit, setFit] = React.useState<Fit | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const engage = useEngagement();
  const hint = useEdgeHint();

  React.useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const measure = (width: number, height: number) => setFit(fitDevice(width, height));
    const box = element.getBoundingClientRect();
    measure(box.width, box.height);
    const observer = new ResizeObserver(([entry]) => measure(entry.contentRect.width, entry.contentRect.height));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const pick = (next: DemoRole) => {
    setRole(next);
    frame.current?.contentWindow?.postMessage({ type: ROLE_MESSAGE, role: next }, window.location.origin);
  };

  const kind = fit?.kind ?? "tablet";
  const device = DEVICES[kind];
  const frameSize = 2 * (device.bezel + device.edge);
  const size = fit
    ? { width: fit.screen.width + frameSize, height: fit.screen.height + frameSize }
    : { width: 0, height: 0 };

  return (
    <section aria-label="Try the platform" className="relative h-[calc(140svh-64px)] lg:h-[calc(140svh-80px)]">
      <div className="sticky top-[64px] h-[calc(100svh-64px)] px-3 py-2 sm:px-6 sm:py-3 lg:top-[80px] lg:h-[calc(100svh-80px)]">
        <div className="mx-auto flex h-full max-w-[1280px] flex-col items-center gap-2 rounded-[16px] bg-[#f8fafa] px-2 pt-2 pb-2 shadow-[0_0_5px_rgb(0_0_0/0.25)] sm:gap-3 sm:px-4 sm:pt-3 sm:pb-3">
          <RoleTabs role={role} onPick={pick} />

          <div ref={stage} className="relative min-h-0 w-full flex-1">
            {fit && (
              <div
                className="absolute top-1/2 left-1/2"
                style={{
                  width: size.width,
                  height: size.height,
                  transform: `translate(-50%, -50%) scale(${fit.scale})`,
                }}
              >
                <Buttons kind={kind} />

                {/* Aluminium edge, then a thin black bezel. */}
                <div
                  className="relative size-full bg-gradient-to-b from-[#dcdee2] via-[#c3c6cc] to-[#a9adb4] shadow-[0_50px_90px_-30px_rgb(16_22_79/0.5),0_14px_28px_-14px_rgb(16_22_79/0.35)]"
                  style={{ borderRadius: device.radius, padding: device.edge }}
                >
                  <div
                    className="relative size-full bg-[#0b0c0e]"
                    style={{ borderRadius: device.radius - device.edge, padding: device.bezel }}
                  >
                    <div
                      className="relative size-full overflow-hidden bg-white"
                      style={{ borderRadius: device.screenRadius }}
                    >
                      {kind === "tablet" ? <TabletBars /> : <PhoneTopBar />}

                      <div
                        className="absolute inset-x-0 overflow-hidden bg-neutral-50"
                        style={{ top: device.top, bottom: device.bottom }}
                      >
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
                          className="block size-full border-0"
                        />
                        {/* Until the mouse settles here, the wheel keeps scrolling the page. */}
                        {!engage.engaged && <div className="absolute inset-0" {...engage.overlay} />}
                        <div
                          aria-hidden
                          className={cn(
                            "pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral-50 transition-opacity duration-500",
                            loaded ? "opacity-0" : "opacity-100",
                          )}
                        >
                          <span className="size-10 animate-spin rounded-full border-[3px] border-brand-200 border-t-brand-900" />
                        </div>
                      </div>

                      {kind === "phone" && <PhoneBottomBar />}

                      {kind === "tablet" ? (
                        // A small notch holding the front camera.
                        <span aria-hidden className="absolute top-0 left-1/2 flex h-[18px] w-[124px] -translate-x-1/2 items-center justify-center rounded-b-[12px] bg-[#0b0c0e]">
                          <span className="size-[7px] rounded-full bg-[#1d2027] ring-1 ring-[#2a2e37]" />
                        </span>
                      ) : (
                        <span aria-hidden className="absolute top-[11px] left-1/2 flex h-[35px] w-[122px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-[14px]">
                          <span className="size-[10px] rounded-full bg-[#14161b] ring-1 ring-[#23262e]" />
                        </span>
                      )}
                      {/* Glass: a faint sheen across the screen. */}
                      <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.06] via-transparent to-transparent" />
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div
              role="status"
              className={cn(
                "pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-neutral-900/90 px-4 py-2 text-[13px] whitespace-nowrap text-white shadow-lg transition-[opacity,translate] duration-300",
                hint ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
              )}
            >
              {hint ? "Move your mouse off the screen to keep scrolling the page" : ""}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Scrolling past the device shouldn't get stuck on it: a cover over the screen
 * passes the wheel to the page until the mouse is moved on it (not just
 * carried there by the page scrolling) or clicked. Leaving the screen
 * covers it again.
 */
function useEngagement() {
  const [engaged, setEngaged] = React.useState(false);
  const lastWheel = React.useRef(0);
  const anchor = React.useRef<{ x: number; y: number } | null>(null);

  React.useEffect(() => {
    const onWheel = () => {
      lastWheel.current = performance.now();
      anchor.current = null;
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, []);

  // While the app has the mouse, the page only hears it once it's left the screen.
  React.useEffect(() => {
    if (!engaged) return;
    const release = () => setEngaged(false);
    document.addEventListener("pointermove", release, { passive: true });
    return () => document.removeEventListener("pointermove", release);
  }, [engaged]);

  const overlay = {
    onPointerMove: (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (performance.now() - lastWheel.current < SETTLE_MS || !anchor.current) {
        anchor.current = { x: event.clientX, y: event.clientY };
        return;
      }
      const moved = Math.hypot(event.clientX - anchor.current.x, event.clientY - anchor.current.y);
      if (moved >= SETTLE_DISTANCE) setEngaged(true);
    },
    onPointerLeave: () => {
      anchor.current = null;
    },
    onPointerDown: () => setEngaged(true),
  };

  return { engaged, overlay };
}

/** Shown when someone keeps scrolling with the app already at its end. */
function useEdgeHint() {
  const [hint, setHint] = React.useState(false);
  React.useEffect(() => {
    let timer = 0;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || (event.data as { type?: string })?.type !== EDGE_MESSAGE) return;
      setHint(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setHint(false), 2400);
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
    };
  }, []);
  return hint;
}

const SYSTEM_FONT = { fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif' };

/** Volume and power buttons, standing just off the frame. */
function Buttons({ kind }: { kind: Kind }) {
  const metal = "absolute bg-gradient-to-b from-[#cfd2d7] to-[#a3a7ae]";
  if (kind === "tablet") {
    return (
      <>
        <span aria-hidden className={cn(metal, "-top-[4px] right-[110px] h-[6px] w-[56px] rounded-t-[3px]")} />
        <span aria-hidden className={cn(metal, "-top-[4px] right-[176px] h-[6px] w-[56px] rounded-t-[3px]")} />
        <span aria-hidden className={cn(metal, "-top-[4px] left-[64px] h-[6px] w-[72px] rounded-t-[3px]")} />
      </>
    );
  }
  return (
    <>
      <span aria-hidden className={cn(metal, "top-[118px] -left-[4px] h-[30px] w-[6px] rounded-l-[3px]")} />
      <span aria-hidden className={cn(metal, "top-[176px] -left-[4px] h-[58px] w-[6px] rounded-l-[3px]")} />
      <span aria-hidden className={cn(metal, "top-[246px] -left-[4px] h-[58px] w-[6px] rounded-l-[3px]")} />
      <span aria-hidden className={cn(metal, "top-[200px] -right-[4px] h-[92px] w-[6px] rounded-r-[3px]")} />
    </>
  );
}

function StatusIcons({ size }: { size: number }) {
  return (
    <span className="flex items-center gap-[5px]">
      <Wifi size={size} strokeWidth={2.4} />
      <BatteryFull size={size + 8} strokeWidth={1.8} />
    </span>
  );
}

function UrlPill({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center justify-center gap-[6px] rounded-[12px] bg-[#eeeff1] text-[#1c1c1e]", className)}>
      <Lock size={13} strokeWidth={2.4} className="shrink-0 text-[#8a8a8e]" />
      <span className="truncate">{URL_TEXT}</span>
    </span>
  );
}

/** iPad Safari: status bar, then the toolbar with the address in the middle. */
function TabletBars() {
  return (
    <div aria-hidden className="absolute inset-x-0 top-0 h-[70px] border-b border-[#e3e4e7] bg-[#f7f7f8] text-[#1c1c1e]" style={SYSTEM_FONT}>
      <div className="flex h-[24px] items-end justify-between px-[26px] text-[13px] font-semibold">
        <span>
          9:41 <span className="font-medium">Fri 4 Dec</span>
        </span>
        <StatusIcons size={15} />
      </div>
      <div className="relative flex h-[46px] items-center justify-between px-[20px] text-[#0a84ff]">
        <span className="flex items-center gap-[22px]">
          <PanelLeft size={21} strokeWidth={1.9} />
          <ChevronLeft size={24} strokeWidth={2} />
          <ChevronRight size={24} strokeWidth={2} className="text-[#c4c4c8]" />
        </span>
        <span className="absolute left-1/2 flex w-[min(440px,calc(100%-300px))] -translate-x-1/2 items-center">
          <UrlPill className="h-[34px] w-full px-[40px] text-[16px]" />
          <RotateCw size={15} strokeWidth={2.2} className="absolute right-[12px] text-[#1c1c1e]" />
        </span>
        <span className="flex items-center gap-[22px]">
          <Share size={20} strokeWidth={1.9} />
          <Plus size={23} strokeWidth={1.9} />
          <Copy size={19} strokeWidth={1.9} />
        </span>
      </div>
    </div>
  );
}

/** iPhone status bar round the Dynamic Island. */
function PhoneTopBar() {
  return (
    <div aria-hidden className="absolute inset-x-0 top-0 flex h-[54px] items-center justify-between bg-[#f7f7f8] px-[34px] pt-[6px] text-[#1c1c1e]" style={SYSTEM_FONT}>
      <span className="text-[16px] font-semibold">9:41</span>
      <StatusIcons size={16} />
    </div>
  );
}

/** iPhone Safari's bottom bar: the address, then the home indicator. */
function PhoneBottomBar() {
  return (
    <div aria-hidden className="absolute inset-x-0 bottom-0 h-[82px] border-t border-[#e3e4e7] bg-[#f7f7f8] px-[14px] pt-[8px]" style={SYSTEM_FONT}>
      <div className="flex items-center gap-[10px] text-[#0a84ff]">
        <ChevronLeft size={24} strokeWidth={2} />
        <UrlPill className="h-[40px] flex-1 px-[12px] text-[16px] shadow-[0_1px_3px_rgb(0_0_0/0.08)]" />
        <Ellipsis size={24} strokeWidth={2} />
      </div>
      <span className="absolute bottom-[8px] left-1/2 h-[5px] w-[134px] -translate-x-1/2 rounded-full bg-black" />
    </div>
  );
}

function RoleTabs({ role, onPick }: { role: DemoRole; onPick: (role: DemoRole) => void }) {
  return (
    <div
      role="tablist"
      aria-label="Sign in as"
      className="relative flex max-w-full shrink-0 items-center gap-0.5 rounded-[12px] bg-[#f1f4f4] p-1 shadow-[0_1px_3px_rgb(0_0_0/0.15)] sm:gap-1"
    >
      {DEMO_ROLES.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={role === item.value}
          onClick={() => onPick(item.value)}
          className={cn(
            "h-8 rounded-[8px] px-2 text-[12px] leading-5 whitespace-nowrap transition-[background-color,color,box-shadow] duration-300 max-[359px]:px-1.5 max-[359px]:text-[11px] sm:px-3 sm:text-[14px]",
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
