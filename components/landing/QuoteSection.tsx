import { GridRow } from "@/components/landing/GridRow";

export function QuoteSection() {
  return (
    <section aria-label="Our belief">
      <GridRow innerClassName="flex justify-center px-2 py-12 lg:py-[50px]">
        <p
          data-reveal="fill"
          className="w-full max-w-[624px] text-center font-landing text-[20px] leading-[30px] text-black sm:text-[24px] sm:leading-[34px]"
        >
          Great learning experiences need more than good teaching. They need the right structure, the right
          tools, and a space where everyone can make progress.
        </p>
      </GridRow>
    </section>
  );
}
