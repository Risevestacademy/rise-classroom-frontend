import type { ReactNode } from "react";

import { lato2, tomatoGrotesk } from "@/app/fonts";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { LegalContents } from "@/components/landing/LegalContents";
import { ScrollToTop } from "@/components/landing/ScrollToTop";
import { LandingMotion } from "@/components/landing/motion/LandingMotion";

export type LegalSection = { id: string; title: string; body: ReactNode };

export const CONTACT_EMAIL = "contact@riseclassroom.com";

export function P({ children }: { children: ReactNode }) {
  return <p>{children}</p>;
}

/* A paragraph that opens with a bold italic label, as in "Account Information:". */
export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p>
      <strong className="font-semibold italic">{label}:</strong> {children}
    </p>
  );
}

export function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-6 marker:text-text-muted">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="font-medium text-text-brand underline underline-offset-2">
      {children}
    </a>
  );
}

/** The privacy policy and terms layout: title, a sticky contents list, and its sections. */
export function LegalPage({
  title,
  updatedOn,
  sections,
}: {
  title: string;
  updatedOn: string;
  sections: LegalSection[];
}) {
  return (
    // display: contents keeps the layout as it was; it only scopes the fonts.
    <div className={`contents ${tomatoGrotesk.variable} ${lato2.variable}`}>
      <ScrollToTop />
      <LandingNav intro={false} />
      <main data-landing-main className="relative overflow-clip bg-white">
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-[72px] pb-24 lg:grid lg:grid-cols-[328px_minmax(0,1fr)] lg:px-8 lg:pt-[100px] lg:pb-32">
          <div aria-hidden className="hidden border-r border-neutral-200 lg:block" />
          <header className="pt-12 pb-12 lg:pt-[72px] lg:pb-14 lg:pl-4">
            <h1 className="text-[36px] leading-[1.15] font-medium tracking-[-0.02em] text-text-primary lg:text-[44px]">
              {title}
            </h1>
            <p className="mt-4 text-[16px] leading-6 text-text-secondary">Updated {updatedOn}</p>
          </header>

          <aside className="hidden border-r border-neutral-200 lg:block">
            <div className="sticky top-24">
              <LegalContents sections={sections.map(({ id, title }) => ({ id, title }))} />
            </div>
          </aside>

          <div className="max-w-[760px] lg:pl-4">
            {sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-title`}
                className={
                  index === 0 ? "scroll-mt-24 pb-10" : "scroll-mt-24 border-t border-neutral-200 py-10"
                }
              >
                <h2
                  id={`${section.id}-title`}
                  className="text-[24px] leading-8 font-medium tracking-[-0.01em] text-text-primary"
                >
                  {section.title}
                </h2>
                <div className="mt-6 flex flex-col gap-4 font-work text-[16px] leading-[1.6] text-text-primary">
                  {section.body}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>
      <LandingFooter />
      <LandingMotion sections={false} />
    </div>
  );
}
