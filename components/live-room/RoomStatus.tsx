import * as React from "react";

import { cn } from "@/lib/utils";

const tones = {
  neutral: "bg-surface-subtle text-icon-primary",
  info: "bg-info-surface text-icon-info",
  warning: "bg-warning-surface text-icon-warning",
  error: "bg-error-surface text-icon-error",
} as const;

/** A full-page message outside the call: before joining, after leaving, or when something went wrong. */
export function RoomStatus({
  icon,
  tone = "neutral",
  title,
  children,
  details,
  actions,
}: {
  icon: React.ReactNode;
  tone?: keyof typeof tones;
  title: string;
  children?: React.ReactNode;
  /** Short facts shown as chips, e.g. "Ended 9:05 PM". */
  details?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    // Keyed by title so each new screen plays its entrance.
    <div key={title} role="status" className="flex flex-1 items-center justify-center p-6">
      <div className="flex w-full max-w-[460px] flex-col items-center gap-6 text-center">
        <span
          className={cn(
            "relative flex size-[72px] items-center justify-center rounded-full [&_svg]:size-8 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.34,1.56,0.64,1)]",
            tones[tone],
          )}
        >
          <span aria-hidden className="absolute inset-0 rounded-full bg-current opacity-0 motion-safe:animate-[room-status-halo_1.2s_ease-out_0.2s_both]" />
          <span aria-hidden className="absolute -inset-2 rounded-full border border-current opacity-15" />
          {icon}
        </span>
        <div className={cn("flex flex-col gap-2", stagger, "motion-safe:animation-delay-100")}>
          <h2 className="text-2xl/8 font-semibold text-balance text-text-primary">{title}</h2>
          {children && <div className="text-base/6 text-pretty text-text-secondary">{children}</div>}
        </div>
        {details && (
          <div
            className={cn(
              "flex flex-wrap items-center justify-center gap-2 text-sm/5 text-text-secondary *:rounded-full *:bg-surface-subtle *:px-3 *:py-1",
              stagger,
              "motion-safe:animation-delay-150",
            )}
          >
            {details}
          </div>
        )}
        {actions && (
          <div className={cn("flex flex-wrap items-center justify-center gap-3", stagger, "motion-safe:animation-delay-200")}>
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

const stagger = "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-3 motion-safe:duration-500 motion-safe:fill-mode-both";

/** Buttons outside the call, from the design's "Join live session" button. */
export const roomButton = {
  primary:
    "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-[3px] border-brand-400 bg-interactive-primary-default px-5 text-base font-medium text-white transition-colors hover:bg-interactive-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus disabled:cursor-not-allowed disabled:border-transparent disabled:bg-interactive-primary-disabled",
  secondary:
    "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-border-default bg-white px-5 text-base font-medium text-text-brand transition-colors hover:border-border-strong hover:bg-interactive-secondary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
};
