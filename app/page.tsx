import { lato2, tomatoGrotesk } from "@/app/fonts";
import { FaqSection } from "@/components/landing/FaqSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { HeroSection } from "@/components/landing/HeroSection";
import { KeywordMarquee } from "@/components/landing/KeywordMarquee";
import { LandingCursor } from "@/components/landing/LandingCursor";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { LandingMotion } from "@/components/landing/motion/LandingMotion";
import { PricingSection } from "@/components/landing/PricingSection";
import { QuoteSection } from "@/components/landing/QuoteSection";
import { ShowcaseSection } from "@/components/landing/ShowcaseSection";
import { SiteJsonLd } from "@/components/landing/SiteJsonLd";
import { StepsSection } from "@/components/landing/StepsSection";
import { ValuesSection } from "@/components/landing/ValuesSection";
import type { Metadata } from "next";

import { pageMetadata, SITE_DESCRIPTION } from "@/lib/site";

export const metadata: Metadata = pageMetadata({ path: "/", description: SITE_DESCRIPTION });

export default function HomePage() {
  return (
    // display: contents keeps the layout as it was; it only scopes the fonts.
    <div className={`contents ${tomatoGrotesk.variable} ${lato2.variable}`}>
      <SiteJsonLd />
      <LandingNav />
      <main data-landing-main className="relative overflow-clip bg-white">
        <HeroSection />
        <ShowcaseSection />
        <KeywordMarquee />
        <ValuesSection />
        <FeaturesSection />
        <StepsSection />
        <PricingSection />
        <QuoteSection />
        <FaqSection />
      </main>
      <LandingFooter />
      <LandingMotion />
      <LandingCursor />
    </div>
  );
}
