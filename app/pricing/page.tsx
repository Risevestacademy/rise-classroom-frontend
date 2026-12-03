import type { Metadata } from "next";

import { lato2, tomatoGrotesk } from "@/app/fonts";
import { GridRow } from "@/components/landing/GridRow";
import { LandingCursor } from "@/components/landing/LandingCursor";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { ScrollToTop } from "@/components/landing/ScrollToTop";
import { LandingMotion } from "@/components/landing/motion/LandingMotion";
import { PricingSection } from "@/components/landing/PricingSection";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Rise Classroom plans: Free, Starter, Plus and Custom.",
  alternates: { canonical: "/pricing" },
};

// TODO: add the full plan-by-plan comparison once the plans are final.
export default function PricingPage() {
  return (
    <div className={`contents ${tomatoGrotesk.variable} ${lato2.variable}`}>
      <ScrollToTop />
      <LandingNav />
      <main className="relative overflow-clip bg-white pt-16 font-landing lg:pt-20">
        <PricingSection page />
        <GridRow innerClassName="py-16 lg:px-10 lg:py-24">
          <div className="flex flex-col items-center gap-2 text-center">
            <h2 className="text-[24px] leading-8 font-medium text-text-primary">Compare plans</h2>
            <p className="max-w-[420px] text-[14px] leading-6 text-text-secondary">
              A full side-by-side breakdown of every plan is on its way.
            </p>
          </div>
        </GridRow>
      </main>
      <LandingFooter />
      <LandingMotion sections={false} />
      <LandingCursor />
    </div>
  );
}
