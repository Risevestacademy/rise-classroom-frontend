import { FaqAccordion } from "@/components/landing/FaqAccordion";
import { GridRow } from "@/components/landing/GridRow";

const FAQS = [
  {
    question: "What is Rise Classroom?",
    answer:
      "Rise Classroom is a learning management platform that helps instructors and learning organizations organize classes, curriculum, learning materials, assignments, and student progress in one connected space.",
  },
  {
    question: "Who can use Rise Classroom?",
    answer:
      "Rise Classroom is designed for individual instructors, academies, schools, and organizations that deliver structured learning programs.",
  },
  {
    question: "Is Rise Classroom free to use?",
    answer:
      "Rise Classroom is designed to offer a free starting option. Details about available features, usage limits, and future paid plans will be provided as the platform's pricing develops.",
  },
  {
    question: "Can I use Rise Classroom for my academy or organization?",
    answer:
      "Yes. Rise Classroom is designed to help organizations manage learning programs, organize cohorts and tracks, coordinate instructors, and monitor student progress.",
  },
  {
    question: "Can I track student progress?",
    answer:
      "Rise Classroom includes a focus on making student progress more visible. Instructors and administrators can use the platform's supported progress-tracking tools to understand how learners are doing.",
  },
  {
    question: "How do I get started with Rise Classroom?",
    answer:
      "Select Start for free on the website and follow the signup process. You'll be able to explore the options available for your learning setup.",
  },
];

export function FaqSection() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="font-landing">
      <GridRow innerClassName="pt-12 pb-10 lg:px-10 lg:pt-[100px]">
        <div className="flex flex-col gap-10 lg:flex-row lg:justify-between lg:gap-0">
          <div className="lg:w-[268px]">
            <h2 id="faq-title" data-reveal="lines" className="text-[32px] leading-[48px] font-medium text-text-primary">
              Totally fair to ask.
            </h2>
            <p data-reveal="lines" className="mt-1 text-[16px] leading-6 font-medium text-text-secondary">
              Everything you need to know about getting started with Rise Classroom.
            </p>
          </div>
          <FaqAccordion items={FAQS} />
        </div>
      </GridRow>
    </section>
  );
}
