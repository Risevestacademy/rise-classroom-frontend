import Image from "next/image";
import Link from "next/link";

import { Logo } from "@/assets/logo";
import { cn } from "@/lib/utils";

const columns = {
  branded: "lg:grid-cols-[654fr_770fr]",
  plain: "lg:grid-cols-[759fr_665fr]",
  showcase: "lg:grid-cols-[728fr_696fr]",
};

/**
 * Brand panel on the left, the current step on the right. Shared by the signed-out flows.
 * Proportions follow the 1440px design: a 654px panel beside a 770px column, with the
 * 358px form centred in that column.
 *
 * The `plain` panel is the sign-up design's: wider (759px beside 665px) and empty,
 * because those steps show the logo above the form instead. The `showcase` panel is the
 * sign-in design's: a 728px panel previewing the product over a dotted wave.
 */
export function AuthShell({
  panel = "branded",
  aside,
  action,
  children,
}: {
  panel?: keyof typeof columns;
  /* Centred in the panel; the panel only shows on large screens. */
  aside?: React.ReactNode;
  /* Top right of the page, e.g. a link to the other flow. */
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className={cn("min-h-dvh bg-neutral-50 lg:grid lg:py-4 lg:pl-4", columns[panel])}>
      {/* Stays in view while a long step scrolls. */}
      <div
        className={cn(
          "sticky top-4 hidden h-[calc(100dvh-2rem)] overflow-hidden bg-brand-primary lg:block",
          panel === "showcase" ? "rounded-2xl" : "rounded-lg",
        )}
      >
        {panel === "branded" && (
          <>
            <div className="absolute inset-x-0 top-[48.4%] flex -translate-y-1/2 justify-center">
              <Link href="/" aria-label="Rise Classroom home">
                <Logo variant="white" size="lg" />
              </Link>
            </div>
            <p className="absolute inset-x-0 bottom-18 text-center text-2xl font-bold [word-spacing:0.3rem] text-neutral-0">
              Learn. Practice. Progress.
            </p>
          </>
        )}
        {panel === "showcase" && <ShowcasePanel />}
        {aside && (
          <div className="absolute inset-0 flex items-center justify-center p-8 xl:p-12">
            {aside}
          </div>
        )}
      </div>

      <div className="relative flex min-h-dvh flex-col lg:min-h-[calc(100dvh-2rem)]">
        {(panel !== "plain" || action) && (
          <div className="flex items-center justify-between gap-4 px-6 pt-6 lg:absolute lg:top-4 lg:right-11 lg:p-0">
            {panel !== "plain" && (
              <Link href="/" aria-label="Rise Classroom home" className="lg:hidden">
                <Logo variant="teal" size="sm" />
              </Link>
            )}
            {action}
          </div>
        )}

        {/* With an action, keeps clear of it above and stays centred by matching it below. */}
        <div
          className={cn(
            "mx-auto flex w-full max-w-[406px] flex-1 flex-col justify-center gap-6 px-6 py-10",
            action && "lg:py-[89px]",
          )}
        >
          {children}
        </div>
      </div>
    </main>
  );
}

/** The top-right link to the other flow: a short prompt and a small bordered button. */
export function AuthSwitch({ prompt, href, label }: { prompt: string; href: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-base leading-[18px] font-medium text-text-primary sm:inline">
        {prompt}
      </span>
      <Link
        href={href}
        className="flex h-[41px] items-center rounded-lg border border-[#d0d2d4] bg-neutral-0 px-4 text-sm leading-5 font-medium text-text-secondary transition-colors hover:bg-neutral-100"
      >
        {label}
      </Link>
    </div>
  );
}

/*
 * The sign-in panel, laid out on a 728 × 992 frame. The product preview keeps its
 * 614:436 ratio and shrinks to fit whichever runs out first, the panel's width or the
 * room between the logo and the tagline.
 */
function ShowcasePanel() {
  return (
    <>
      <div className="absolute top-[1.92%] left-[0.27%] h-[96.17%] w-[99.73%]">
        <Image src="/sign-in/dots.png" alt="" fill sizes="50vw" className="object-cover" />
      </div>

      <div className="relative flex h-full flex-col pt-[39px] pb-11 text-neutral-0">
        <Link href="/" aria-label="Rise Classroom home" className="ml-11 w-fit">
          <Image src="/sign-in/logo-white.svg" alt="" width={137} height={32} unoptimized priority />
        </Link>

        <div className="flex min-h-0 flex-1 items-center justify-center py-6 [container-type:size]">
          <div className="relative aspect-[614/436] w-[min(84.34cqw,calc(100cqh*614/436))] translate-x-[0.8%]">
            <Image
              src="/sign-in/student-profile.png"
              alt=""
              width={1126}
              height={802}
              sizes="(min-width: 1024px) 40vw, 0px"
              priority
              className="absolute top-[8.03%] left-0 h-[91.97%] w-[91.69%] rounded-lg"
            />
            <Image
              src="/sign-in/attendance-card.png"
              alt=""
              width={468}
              height={396}
              sizes="(min-width: 1024px) 17vw, 0px"
              priority
              className="absolute top-0 right-0 h-[45.41%] w-[38.11%]"
            />
          </div>
        </div>

        <div className="flex flex-col gap-4 px-11">
          <p className="font-landing text-4xl leading-10 font-medium">
            One platform.
            <br />
            Every part of learning.
          </p>
          <p className="text-base leading-[18px] text-[#d9d9d9]">
            Bring your programs, people and learning
            <br />
            activities together in one connected place.
          </p>
        </div>
      </div>
    </>
  );
}
