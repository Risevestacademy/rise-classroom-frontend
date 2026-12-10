import { HoverPrefetchLink } from "@/components/landing/HoverPrefetchLink";
import { RollText } from "@/components/landing/RollText";
import { CtaLabel } from "@/components/landing/CtaLabel";

export function HeroSection() {
  return (
    <section
      id="top"
      className="relative flex flex-col items-center bg-white px-4 pt-[136px] pb-[96px] font-tomato lg:h-[720px] lg:pt-[249px] lg:pb-0"
    >
      {/* Sinks back as the product rises over it; tilts a little towards the mouse. */}
      <div data-hero-content className="flex w-full flex-col items-center">
        <h1 data-hero-tilt className="flex flex-col items-center gap-2 text-center text-[30px] leading-[36px] font-extrabold text-text-primary sm:text-[48px] sm:leading-[52px]">
          <span data-intro="line" className="block overflow-clip">
            ONE PLATFORM.
          </span>{" "}
          {/* One row only once the widest word (MANAGING.) fits beside "EVERY PART OF",
              so the line never wraps mid-cycle or outgrows its fixed height. */}
          <span className="flex flex-col items-center justify-center gap-x-3 min-[760px]:h-[84px] min-[760px]:flex-row">
            <span data-intro="line" className="block overflow-clip">
              EVERY PART OF
            </span>{" "}
            {/* The highlight is drawn in from the left, then tips into its tilt.
                Its word keeps changing, so screen readers get the first one only. */}
            <span className="sr-only">LEARNING.</span>
            <span
              aria-hidden
              data-intro="highlight"
              style={{ transform: "rotate(-2.4deg)" }}
              className="mt-2 block rounded-[8px] bg-landing-lavender px-4 py-2.5 min-[760px]:mt-0"
            >
              <span data-intro="highlight-text" className="block overflow-clip whitespace-nowrap">
                LEARNING.
              </span>
            </span>
          </span>
        </h1>

        <p
          data-intro="sub"
          className="mt-3 w-full max-w-[501px] text-center font-landing text-[16px] leading-6 font-medium text-text-secondary"
        >
          Bring classes, learning materials, assignments and progress together in one connected space
          built for educators and learners.
        </p>

        <div data-intro="ctas" className="mt-11 flex items-center gap-4">
          <HoverPrefetchLink
            href="/sign-up"
            className="landing-cta flex h-[56px] w-[137px] items-center justify-center rounded-full border-2 border-brand-200 bg-brand-900 text-[14px] leading-5 font-medium text-white [--cta-ink:var(--color-brand-900)]"
          >
            <CtaLabel>Request access</CtaLabel>
          </HoverPrefetchLink>
          <HoverPrefetchLink
            href="/showcase"
            className="landing-btn flex h-[56px] w-[185px] items-center justify-center rounded-full border border-border-strong text-[14px] leading-5 font-medium text-text-primary [--btn-fill:var(--color-brand-50)]"
          >
            <RollText>Explore the platform</RollText>
          </HoverPrefetchLink>
        </div>
      </div>
    </section>
  );
}
