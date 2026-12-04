import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * One row of the landing page grid: a full-width hairline under it and the
 * centre column's side lines (200px in from each edge at 1440), with a dot
 * where the lines meet. data-grid-line marks the lines that draw themselves
 * in as the row scrolls into view.
 */
export function GridRow({
  className,
  innerClassName,
  children,
  ...props
}: ComponentProps<"div"> & { innerClassName?: string }) {
  return (
    <div data-grid-row className={cn("relative px-4 lg:px-0", className)} {...props}>
      <div className={cn("relative mx-auto w-full max-w-[1040px]", innerClassName)}>
        {children}
        <span aria-hidden data-grid-line="y" className="absolute inset-y-0 left-0 hidden w-px origin-top bg-landing-line lg:block" />
        <span aria-hidden data-grid-line="y" className="absolute inset-y-0 right-0 hidden w-px origin-top bg-landing-line lg:block" />
        <span aria-hidden className="absolute -bottom-[2px] -left-[2px] z-10 hidden size-[5px] rounded-full bg-landing-line lg:block" />
        <span aria-hidden className="absolute -right-[2px] -bottom-[2px] z-10 hidden size-[5px] rounded-full bg-landing-line lg:block" />
      </div>
      <span aria-hidden data-grid-line="x" className="absolute inset-x-0 bottom-0 h-px origin-left bg-landing-line" />
    </div>
  );
}
