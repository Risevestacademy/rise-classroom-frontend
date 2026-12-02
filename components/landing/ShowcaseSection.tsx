import { ShowcaseGradient } from "@/components/landing/ShowcaseGradient";
import { ShowcaseTabs } from "@/components/landing/ShowcaseTabs";

/** The product on a lit glass wall, right under the hero. */
export function ShowcaseSection() {
  return (
    <section
      id="product"
      aria-label="Product tour"
      className="relative isolate overflow-hidden px-4 pt-12 pb-12 lg:h-[886px] lg:px-0 lg:pt-[78px] lg:pb-0"
    >
      <ShowcaseGradient />
      <div data-showcase className="mx-auto w-full max-w-[923px]">
        <ShowcaseTabs />
      </div>
    </section>
  );
}
