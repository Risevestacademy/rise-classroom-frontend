import type { Metadata } from "next";

import { lato2, tomatoGrotesk } from "@/app/fonts";
import { LandingCursor } from "@/components/landing/LandingCursor";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { ScrollToTop } from "@/components/landing/ScrollToTop";
import { LandingMotion } from "@/components/landing/motion/LandingMotion";
import { PlanCompare } from "@/components/landing/PlanCompare";
import { PLUS_PRICE } from "@/components/landing/plan-limits";
import { PricingSection } from "@/components/landing/PricingSection";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/pricing",
  title: "Pricing",
  description: `Start free on the Starter plan, grow your academy on Plus at ${PLUS_PRICE.usd} a month, or talk to us about a Custom plan for your organization.`,
});

export default function PricingPage() {
  return (
    <div className={`contents ${tomatoGrotesk.variable} ${lato2.variable}`}>
      <ScrollToTop />
      <LandingNav />
      <main className="relative overflow-clip bg-white pt-16 font-landing lg:pt-20">
        <PricingSection page />
        <PlanCompare />
      </main>
      <LandingFooter />
      <LandingMotion sections={false} />
      <LandingCursor />
    </div>
  );
}
