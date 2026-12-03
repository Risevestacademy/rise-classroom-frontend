import type { Metadata } from "next";
import Image from "next/image";

import { lato2, tomatoGrotesk } from "@/app/fonts";
import { GridRow } from "@/components/landing/GridRow";
import { LandingCursor } from "@/components/landing/LandingCursor";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { LandingMotion } from "@/components/landing/motion/LandingMotion";
import { ScrollToTop } from "@/components/landing/ScrollToTop";
import { ShowcaseTablet } from "@/components/landing/showcase/ShowcaseTablet";

export const metadata: Metadata = {
  title: "Explore the platform",
  description:
    "Try Rise Classroom as an admin, mentor, instructor or student: a connected learning space to organize programs, deliver lessons and track progress.",
  alternates: { canonical: "/showcase" },
};

export default function ShowcasePage() {
  return (
    <div className={`contents ${tomatoGrotesk.variable} ${lato2.variable}`}>
      <ScrollToTop />
      <LandingNav />
      <main className="relative overflow-clip bg-white pt-16 font-landing lg:pt-20">
        <GridRow innerClassName="px-0 pt-10 pb-12 lg:px-10 lg:pt-16 lg:pb-0">
          <Image
            src="/landing/v2/showcase-platform.webp"
            alt=""
            width={599}
            height={299}
            priority
            className="mx-auto h-auto w-full max-w-[599px]"
          />
          <div className="mt-10 flex flex-col gap-3 lg:mt-[46px] lg:flex-row lg:items-end lg:justify-between">
            <h1 data-reveal="lines" className="text-[32px] leading-9 font-medium text-black">
              Meet the platform
            </h1>
            <p data-reveal="lines" className="max-w-[357px] text-[14px] leading-[18px] text-text-secondary">
              A connected learning space to organize programs, deliver meaningful learning experiences, bring
              people together and track progress from one place
            </p>
          </div>
        </GridRow>
        <div className="px-4 pt-12 pb-16 lg:px-0 lg:pt-[100px] lg:pb-24">
          <div className="mx-auto w-full max-w-[959px]">
            <ShowcaseTablet />
          </div>
        </div>
      </main>
      <LandingFooter />
      <LandingMotion sections={false} />
      <LandingCursor />
    </div>
  );
}
