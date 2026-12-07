import { GridRow } from "@/components/landing/GridRow";

const KEYWORDS = ["Cohorts", "Progress", "Assignments", "Community", "Feedback"];

/** An endless strip of what Rise brings together; the landing motion drives it. */
export function KeywordMarquee() {
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden} className="flex shrink-0 items-center">
      {KEYWORDS.map((keyword) => (
        <li key={keyword} className="px-6 py-2.5 font-landing text-[16px] leading-6 font-medium text-text-primary">
          {keyword}
        </li>
      ))}
    </ul>
  );

  return (
    <section aria-label="What Rise Classroom brings together">
      <GridRow innerClassName="py-8 lg:pt-[60px] lg:pb-[64px]">
        {/* Faded at the ends so words slide in and out rather than being cut. */}
        <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_18%,#000_82%,transparent)]">
          <div data-marquee-track className="flex w-max">
            {row(false)}
            {row(true)}
            {row(true)}
            {row(true)}
          </div>
        </div>
      </GridRow>
    </section>
  );
}
