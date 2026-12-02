import Image from "next/image";

import { GridRow } from "@/components/landing/GridRow";
import { HoverPrefetchLink } from "@/components/landing/HoverPrefetchLink";
import { CallingIcon, CheckIcon } from "@/components/landing/LandingIcons";
import { RollText } from "@/components/landing/RollText";
import { cn } from "@/lib/utils";

const CONTACT_EMAIL = "contact@riseclassroom.com";
const mail = (subject: string) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

const PLANS = [
  {
    name: "Free",
    blurb: "Everything you need to get your learning space started",
    price: "$0",
    local: null,
    cta: { label: "Request access", href: "/sign-up" },
    features: [
      "Limited student capacity",
      "Basic learning management",
      "Curriculum and cohort management",
      "Assignments and feedback",
      "Essential progress tracking",
      "Standard live session access",
      "Limited Leafy (AI tool) access",
    ],
  },
  {
    name: "Plus",
    blurb: "More capacity and advanced tools for growing learning environments.",
    price: "$20",
    local: "₦ 27,140",
    // TODO: point at the Plus sign-up once it exists.
    cta: { label: "Explore Rise Plus", href: mail("Rise Classroom Plus") },
    features: [
      "Higher student capacity",
      "Increased Leafy usage",
      "More cohorts and learning programs",
      "Expanded live session capabilities",
      "Advanced analytics and reporting",
      "Priority support",
    ],
  },
] as const;

export function PricingSection() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="font-landing">
      <GridRow innerClassName="pt-12 pb-10 lg:px-10 lg:pt-[100px]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <h2 id="pricing-title" data-reveal="lines" className="text-[32px] leading-[38px] font-medium text-text-primary">
            Start free.
            <br />
            Upgrade to scale.
          </h2>
          <p data-reveal="lines" className="text-[14px] leading-6 text-text-secondary lg:w-[302px]">
            Everything you need to get started, with room to grow as your learning community expands.
          </p>
        </div>

        <ul data-reveal-group className="mt-10 grid gap-4 md:grid-cols-2">
          {PLANS.map((plan) => {
            const plus = plan.name === "Plus";
            return (
              <li
                key={plan.name}
                data-reveal-item
                data-pricing-card
                className={cn(
                  "group relative overflow-hidden rounded-[32px] p-2",
                  plus ? "bg-[linear-gradient(180deg,#080d38_0%,#20286f_100%)]" : "bg-neutral-100",
                )}
              >
                {/* A soft light sweeps across the Plus card on hover. */}
                {plus && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.18),transparent)] opacity-0 transition-[left,opacity] duration-1000 ease-out group-hover:left-[120%] group-hover:opacity-100"
                  />
                )}
                <div className="flex h-[54px] items-center justify-between px-4 py-2">
                  <h3 className={cn("text-[20px] leading-[38px] font-semibold", plus ? "text-white" : "text-black")}>{plan.name}</h3>
                  {plus && (
                    <span className="rounded-full bg-[#e8f1ff] px-2 py-1 font-tomato text-[14px] leading-5 font-medium text-[#2563a8]">
                      Recommended
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-6 rounded-[24px] bg-white p-4">
                  <p className="max-w-[305px] text-[14px] leading-5 text-text-secondary">{plan.blurb}</p>
                  <div className={cn("flex flex-col rounded-[24px] border border-border-default p-4", plus ? "gap-5" : "gap-6")}>
                    <div className="flex flex-col gap-2">
                      <p className="font-tomato text-[32px] leading-10 font-semibold text-text-primary">
                        {plan.price}
                        <span className="text-[18px] leading-6 text-text-secondary">/month</span>
                      </p>
                      {plan.local && <p className="font-tomato text-[16px] leading-6 font-medium text-text-secondary">{plan.local}</p>}
                    </div>
                    <HoverPrefetchLink
                      href={plan.cta.href}
                      className="landing-btn flex h-10 items-center justify-center rounded-full bg-brand-950 font-tomato text-[14px] leading-5 font-medium text-white [--btn-fill:var(--color-brand-800)]"
                    >
                      <RollText>{plan.cta.label}</RollText>
                    </HoverPrefetchLink>
                  </div>
                  <ul className="flex flex-col gap-2 px-4 py-2">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-[14px] leading-5 text-text-primary">
                        <CheckIcon className="shrink-0" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>

        <div
          data-reveal="up"
          className="group mt-6 flex flex-col items-center gap-4 rounded-[32px] bg-[#f0eeff] px-6 py-[30px] text-center lg:px-[160px]"
        >
          <div data-tailored-avatars className="flex items-center -space-x-2">
            <Image src="/landing/v2/avatar-tailored.svg" alt="" width={48} height={48} unoptimized />
            <span className="flex size-11 items-center justify-center rounded-full bg-[#f8fafa] text-text-primary group-hover:animate-[landing-ring_0.9s_ease-in-out]">
              <CallingIcon />
            </span>
          </div>
          <div className="flex flex-col items-center gap-6">
            <div className="flex flex-col gap-1">
              <h3 className="text-[18px] leading-6 font-semibold text-black">Need something more tailored?</h3>
              <p className="text-[14px] leading-5 text-black">
                Let&apos;s build a learning environment around your organization&apos;s needs, goals and scale.
              </p>
            </div>
            <a
              href={mail("Rise Classroom for organizations")}
              className="landing-btn flex h-10 items-center rounded-full bg-brand-950 px-4 font-tomato text-[14px] leading-5 font-medium text-white [--btn-fill:var(--color-brand-800)]"
            >
              <RollText>Talk to our team</RollText>
            </a>
          </div>
        </div>
      </GridRow>
    </section>
  );
}
