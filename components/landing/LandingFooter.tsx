import Image from "next/image";
import Link from "next/link";

import { FooterTrees } from "@/components/landing/FooterTrees";
import { HoverPrefetchLink } from "@/components/landing/HoverPrefetchLink";
import { RollText } from "@/components/landing/RollText";

/* TODO: Help Center and Terms of Service don't exist yet; point these at them
   when they do. Section links are rooted at "/" so they also work from the
   privacy policy page. */
/* Same inbox as the pricing section's "Contact us". */
const contactEmail = "contact@riseclassroom.com";

const FOOTER_COLUMNS = [
  {
    title: "Platform",
    links: [
      { label: "Overview", href: "/#product" },
      { label: "Features", href: "/#solutions" },
      { label: "Pricing", href: "/#pricing" },
    ],
  },
  {
    title: "Products",
    links: [
      { label: "Web Platform", href: "/sign-in" },
      { label: "Student App", href: "/#app" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { label: "For Organizations", href: "/#solutions" },
      { label: "For Instructors", href: "/#solutions" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "FAQs", href: "/#faq" },
      { label: "Contact", href: `mailto:${contactEmail}` },
      /* Hidden until the Help Center page exists. */
      /* { label: "Help Center", href: "#" }, */
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      /* Hidden until the Terms of Service page exists. */
      /* { label: "Terms of Service", href: "#" }, */
    ],
  },
];

/**
 * The night-sky footer: the mobile app card, a last call to action, the links,
 * and the growth trees along the bottom. data-footer-dusk is a light wash the
 * landing motion fades out as the footer arrives, so the page darkens into it
 * like evening falling, rather than meeting a hard edge.
 */
export function LandingFooter() {
  return (
    <footer
      data-landing-footer
      className="relative isolate overflow-hidden bg-[linear-gradient(180deg,#080d38_0%,#20286f_100%)] pt-[64px] lg:pt-[92px]"
    >
      <span aria-hidden data-footer-dusk className="pointer-events-none absolute inset-0 -z-10 bg-white opacity-0" />

      {/* Mobile app card: the phone stands proud of the card's top edge. */}
      <div id="app" className="mx-auto w-full max-w-[1040px] px-4 lg:px-px">
        <div data-app-card className="relative pt-[53px]">
          <div className="relative overflow-hidden rounded-[24px] bg-brand-200 px-6 pt-8 pb-[300px] sm:pb-8 lg:h-[320px] lg:px-[60px] lg:pt-[54px] lg:pb-0">
            <Image
              aria-hidden
              data-ribbon
              src="/landing/v2/ribbon.svg"
              alt=""
              width={547}
              height={333}
              unoptimized
              className="absolute bottom-[-73px] left-[40%] max-w-none sm:top-[60px] sm:bottom-auto sm:left-[553px]"
            />
            <div className="relative flex max-w-[440px] flex-col items-start">
              <span className="rounded-full border border-border-default bg-brand-50 px-5 py-2.5 font-tomato text-[16px] leading-6 font-medium text-text-secondary">
                Coming soon!
              </span>
              <h2 className="mt-5 font-landing text-[32px] leading-[38px] font-medium text-black lg:text-[40px] lg:leading-[44px]">
                Rise Classroom
                <br />
                <em className="font-medium">with you anywhere.</em>
              </h2>
              <p className="mt-3 font-landing text-[16px] leading-6 text-text-secondary">
                The mobile app for students to learn, stay on track
                <br className="hidden sm:block" /> and keep up with their program anywhere.
              </p>
            </div>
          </div>
          <Image
            data-app-phone
            src="/landing/v2/app-phone.webp"
            alt="The Rise Classroom student app on a phone, showing a lesson in progress and an upcoming live class"
            width={271}
            height={375}
            sizes="271px"
            className="absolute -bottom-0.5 left-1/2 w-[220px] -translate-x-1/2 sm:left-auto sm:w-[271px] sm:translate-x-0 lg:left-[686px]"
          />
        </div>
      </div>

      {/* Last call to action. */}
      <div className="mx-auto mt-[100px] flex max-w-[459px] flex-col items-center gap-6 px-4 text-center lg:mt-[138px]">
        <div className="flex flex-col gap-6">
          <h2 className="flex flex-col gap-2 font-landing">
            <span data-reveal="lines" className="text-[32px] leading-10 text-white sm:whitespace-nowrap lg:text-[40px]">
              Bring everything together.
            </span>
            <span data-reveal="lines" className="text-[28px] leading-10 font-medium text-landing-lavender sm:whitespace-nowrap lg:text-[36px]">
              Make learning work better.
            </span>
          </h2>
          <p className="mx-auto max-w-[361px] font-landing text-[16px] leading-5 text-white">
            Give your learning community the structure, tools, and support it needs to thrive.
          </p>
        </div>
        <HoverPrefetchLink
          href="/sign-up"
          data-magnetic
          className="landing-btn flex h-11 items-center rounded-full border border-border-default bg-white px-5 font-tomato text-[16px] leading-6 text-text-secondary [--btn-fill:var(--color-brand-100)]"
        >
          <RollText>Request access</RollText>
        </HoverPrefetchLink>
      </div>

      {/* Logo and links: the footer runs 80px from each edge, wider than the page grid. */}
      <div className="mx-auto mt-[100px] flex max-w-[1440px] flex-col gap-10 px-6 lg:mt-[142px] lg:flex-row lg:items-start lg:justify-between lg:px-[80px]">
        <Link href="/" aria-label="Rise Classroom home" className="flex shrink-0 items-start gap-2">
          <Image src="/landing/v2/logo-mark-white.svg" alt="" width={58} height={47} unoptimized className="mt-2.5" />
          <span className="flex flex-col">
            <span className="font-tomato text-[24px] leading-8 font-semibold text-white">rise</span>
            <Image src="/landing/v2/logo-classroom-white.svg" alt="Classroom" width={147} height={22} unoptimized className="-mt-0.5" />
          </span>
        </Link>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-[52px] gap-y-8 sm:flex">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="font-tomato text-[18px] leading-6 font-semibold text-white">{column.title}</h2>
              <ul className="mt-4 flex flex-col gap-2">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <HoverPrefetchLink
                      href={link.href}
                      className="landing-underline block w-fit font-work text-[14px] leading-5 font-medium tracking-[-0.14px] whitespace-nowrap text-neutral-350 transition-colors hover:text-white"
                    >
                      {link.label}
                    </HoverPrefetchLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* The trees sit 20px in from each edge at 1440 and scale with the width. */}
      {/* On phones the row keeps a readable size and lines up on the right, so the big tree stays whole. */}
      <div className="mt-[64px] flex justify-end overflow-hidden px-5 sm:justify-center lg:mt-[102px]">
        <FooterTrees className="block aspect-[1400/417] w-[max(640px,100%)] max-w-none shrink-0" />
      </div>
    </footer>
  );
}
