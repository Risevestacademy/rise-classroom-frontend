import Image from "next/image";
import Link from "next/link";

import { HoverPrefetchLink } from "@/components/landing/HoverPrefetchLink";
import { NavProducts } from "@/components/landing/NavProducts";
import { RollText } from "@/components/landing/RollText";

/* Rooted at "/" so they also work from other pages, like the privacy policy. */
const NAV_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Pricing", href: "/#pricing" },
];

/* intro={false} leaves out the hero intro hook, which keeps the nav hidden
   until the home page's intro animation shows it. */
export function LandingNav({ intro = true }: { intro?: boolean }) {
  return (
    <header
      data-landing-nav
      data-intro={intro ? "nav" : undefined}
      className="fixed inset-x-0 top-0 z-50 h-[64px] bg-white/90 font-tomato shadow-[0_4px_53.5px_rgb(0_0_0/0.09)] backdrop-blur-md lg:h-[80px]"
    >
      <nav className="mx-auto flex h-full w-full max-w-[1040px] items-center justify-between px-3 min-[360px]:px-4 lg:px-0">
        <Link href="/" aria-label="Rise Classroom home" className="shrink-0">
          <Image
            src="/landing/v2/logo-nav.svg"
            alt="Rise Classroom"
            width={137}
            height={34}
            preload
            unoptimized
            className="h-[22px] w-auto min-[360px]:h-7 lg:h-[34px] lg:translate-y-[3px]"
          />
        </Link>

        {/* The pill behind the links slides to whichever one is hovered. */}
        <div className="hidden p-1 lg:block">
          <ul data-nav-links className="relative flex gap-2 rounded-[12px] bg-white">
            <span
              aria-hidden
              data-nav-pill
              className="pointer-events-none absolute top-0 left-0 h-10 rounded-[8px] bg-brand-50 opacity-0"
            />
            <NavProducts />
            {NAV_LINKS.map((link) => (
              <li key={link.label} className="relative">
                <Link
                  href={link.href}
                  className="flex h-10 items-center rounded-[8px] px-4 text-[14px] leading-5 font-medium text-text-primary"
                >
                  <RollText>{link.label}</RollText>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-1 min-[360px]:gap-2">
          <HoverPrefetchLink
            href="/sign-in"
            className="landing-btn flex h-10 items-center rounded-2xl bg-white px-3 text-[14px] leading-5 font-medium text-text-brand [--btn-fill:var(--color-brand-50)] sm:px-4"
          >
            <RollText>Sign in</RollText>
          </HoverPrefetchLink>
          <HoverPrefetchLink
            href="/sign-up"
            data-magnetic
            data-flow
            className="landing-flow flex h-10 items-center rounded-full bg-brand-950 px-3 text-[14px] leading-5 font-medium text-white ring-3 ring-brand-400 hover:text-brand-950 hover:ring-brand-950 sm:px-4"
          >
            <span aria-hidden data-flow-fill />
            <RollText>Request access</RollText>
          </HoverPrefetchLink>
        </div>
      </nav>
    </header>
  );
}
