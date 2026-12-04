import Image from "next/image";

import { GridRow } from "@/components/landing/GridRow";
import { HoverPrefetchLink } from "@/components/landing/HoverPrefetchLink";
import { CheckIcon } from "@/components/landing/LandingIcons";
import { CUSTOM_FROM_STUDENTS, CUSTOM_PRICE, PLAN_LIMITS, PLAN_TEAM, PLUS_PRICE } from "@/components/landing/plan-limits";
import { RollText } from "@/components/landing/RollText";
import { cn } from "@/lib/utils";
import { CtaLabel } from "@/components/landing/CtaLabel";

const CONTACT_EMAIL = "contact@riseclassroom.com";
const mail = (subject: string) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

type Plan = {
  name: string;
  /** Pre-rendered card gradient, from scripts/landing-gradients.mjs, and its base colour while it loads. */
  gradient: string;
  base: string;
  dark?: boolean;
  badge?: string;
  /** Who the plan is for, under its name. */
  audience: string;
  /** null while the price is still being decided. */
  price: string | null;
  per?: string;
  local?: string;
  cta: { label: string; href: string };
  includes: string;
  features: string[];
  /** Shown instead of a feature list while a plan's details are being decided. */
  note?: string;
};

const PLANS: Plan[] = [
  {
    name: "Starter",
    audience: "Trying it out",
    gradient: "plan-starter",
    base: "#e6e9ff",
    price: "$0",
    per: "/mo",
    cta: { label: "Request access", href: "/sign-up" },
    includes: "Try Rise Classroom with",
    features: [
      `Up to ${PLAN_LIMITS.starter.students} students`,
      `${PLAN_LIMITS.starter.cohorts} cohort and ${PLAN_LIMITS.starter.tracks} track`,
      `${PLAN_TEAM.starter.instructors} instructor and ${PLAN_TEAM.starter.mentors} mentor`,
      "Curriculum, lessons and assignments",
      `${PLAN_LIMITS.starter.liveHours} hours of live classes a month`,
      `Class recordings kept for ${PLAN_LIMITS.starter.recordingDays} days`,
      "Basic progress view",
    ],
  },
  {
    name: "Plus",
    audience: "Small academy or bootcamp",
    gradient: "plan-plus",
    base: "#10164f",
    dark: true,
    badge: "Recommended",
    price: PLUS_PRICE.usd,
    per: "/mo",
    local: `${PLUS_PRICE.local} per month`,
    // TODO: point at the Plus sign-up once it exists.
    cta: { label: "Explore Rise Plus", href: mail("Rise Classroom Plus") },
    includes: "Everything in Starter, and",
    features: [
      `Up to ${PLAN_LIMITS.plus.students} students`,
      `${PLAN_LIMITS.plus.cohorts} active cohorts and ${PLAN_LIMITS.plus.tracks} tracks`,
      `${PLAN_TEAM.plus.instructors} instructors and ${PLAN_TEAM.plus.mentors.toLowerCase()} mentors`,
      `${PLAN_LIMITS.plus.liveHours} hours of live classes a month`,
      `Class recordings kept for ${PLAN_LIMITS.plus.recordingDays} days`,
      "Early access to Leafy AI",
      "Advanced analytics and reporting",
      "Priority support",
    ],
  },
  {
    name: "Custom",
    audience: `Companies, universities, ${CUSTOM_FROM_STUDENTS}+ students`,
    gradient: "plan-custom",
    base: "#e4f2ee",
    price: `From ${CUSTOM_PRICE.usd}`,
    per: "/mo",
    local: `From ${CUSTOM_PRICE.local} per month`,
    cta: { label: "Talk to our team", href: mail("Rise Classroom for organizations") },
    includes: "Everything in Plus, and",
    features: [
      `${CUSTOM_FROM_STUDENTS}+ students, with limits set around you`,
      "Custom branding",
      "Single sign-on (SSO)",
      "Dedicated support",
      "Data export",
    ],
  },
];

/** Plans side by side, each headed by a grainy gradient card, as on ElevenLabs' pricing page. */
/** On the /pricing page (`page`) the heading is the page's h1 and there's no link to itself. */
export function PricingSection({ page = false }: { page?: boolean }) {
  const Heading = page ? "h1" : "h2";
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="font-landing">
      <GridRow innerClassName={cn("pt-12 pb-8 lg:px-10 lg:pb-10", page ? "lg:pt-16" : "lg:pt-[100px]")}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-3">
            <Heading
              id="pricing-title"
              data-reveal="lines"
              className={cn(
                "font-medium text-text-primary",
                page ? "text-[40px] leading-[46px] lg:text-[56px] lg:leading-[62px]" : "text-[32px] leading-[38px]",
              )}
            >
              Start free.
              <br />
              Upgrade to scale.
            </Heading>
            <p data-reveal="lines" className="max-w-[360px] text-[14px] leading-6 text-text-secondary">
              Everything you need to get started, with room to grow as your learning community expands.
            </p>
          </div>
          {!page && (
          <HoverPrefetchLink
            href="/pricing#compare"
            className="landing-btn flex h-11 w-fit items-center gap-2 rounded-full bg-white px-5 text-[14px] leading-5 font-medium text-text-primary ring-1 ring-landing-line ring-inset [--btn-fill:var(--color-brand-50)]"
          >
            <RollText>Compare all plans</RollText>
            <span aria-hidden>→</span>
          </HoverPrefetchLink>
          )}
        </div>
      </GridRow>

      <GridRow>
        <ul data-reveal-group className="grid sm:grid-cols-2 lg:grid-cols-3">
          {PLANS.map((plan, index) => (
            <li
              key={plan.name}
              data-reveal-item
              className={cn(
                "flex flex-col border-landing-line py-4 sm:px-3 lg:py-3",
                index > 0 && "lg:border-l",
                index % 2 === 1 && "sm:border-l",
              )}
            >
              <div
                className="group relative isolate flex h-[212px] flex-col justify-between overflow-hidden rounded-[16px] p-5"
                style={{ backgroundColor: plan.base }}
              >
                <Image
                  src={`/landing/v2/gradients/${plan.gradient}.webp`}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
                  unoptimized
                  className="object-cover transition-transform duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
                />
                <span aria-hidden className="landing-grain" />
                <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[16px] ring-1 ring-black/[0.06] ring-inset" />

                <div className={cn("relative flex flex-col items-start gap-3", plan.dark ? "text-white" : "text-text-primary")}>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-[24px] leading-7 font-medium">{plan.name}</h3>
                    <p className="text-[13px] leading-5 opacity-75">{plan.audience}</p>
                  </div>
                  {plan.badge && (
                    <span className="inline-flex h-6 items-center rounded-lg border border-white px-2.5 font-tomato text-[12px] leading-none font-medium">
                      {plan.badge}
                    </span>
                  )}
                </div>

                <div className={cn("relative flex flex-col gap-1", plan.dark ? "text-white" : "text-text-primary")}>
                  {plan.price ? (
                    <p className="font-tomato text-[28px] leading-8 font-semibold">
                      {plan.price}
                      {plan.per && <span className="ml-1 text-[14px] font-medium opacity-70">{plan.per}</span>}
                    </p>
                  ) : (
                    <p className="font-tomato text-[20px] leading-8 font-semibold">Pricing soon</p>
                  )}
                  {plan.local && <p className="text-[13px] leading-5 opacity-75">{plan.local}</p>}
                </div>
              </div>

              <HoverPrefetchLink
                href={plan.cta.href}
                className="landing-cta mt-4 flex h-11 items-center justify-center rounded-full bg-brand-950 font-tomato text-[14px] leading-5 font-medium text-white"
              >
                <CtaLabel>{plan.cta.label}</CtaLabel>
              </HoverPrefetchLink>

              <p className="mt-8 flex items-center gap-2 border-b border-dashed border-landing-line pb-3 text-[13px] leading-5 text-text-secondary">
                {plan.includes}
                <span aria-hidden>↴</span>
              </p>
              {plan.features.length > 0 ? (
                <ul>
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-3 border-b border-dashed border-landing-line py-3 text-[14px] leading-5 text-text-primary"
                    >
                      <CheckIcon className="shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-3 text-[14px] leading-5 text-text-secondary">{plan.note}</p>
              )}
            </li>
          ))}
        </ul>
      </GridRow>
    </section>
  );
}
