import { type Feature, FeaturesShowcase } from "@/components/landing/FeaturesShowcase";
import { GridRow } from "@/components/landing/GridRow";

const screens = (name: string, count: number, alt: string) =>
  Array.from({ length: count }, (_, i) => ({ src: `/landing/v2/feature-${name}-${i + 1}.webp`, alt }));

const FEATURES: Feature[] = [
  {
    title: "Curriculum & Learning",
    body: "Organize tracks, lessons, resources, and learning materials",
    screens: screens("curriculum", 4, "A curriculum's modules, lessons and resources in Rise Classroom"),
  },
  {
    title: "Assignments & Feedback",
    body: "Create assignments, review submissions, and share meaningful feedback.",
    screens: screens("assignments", 5, "Creating an assignment and grading its submissions in Rise Classroom"),
  },
  {
    title: "Live Sessions",
    body: "Bring instructors, mentors, and students together in real time.",
    screens: screens("live", 2, "A live class in Rise Classroom"),
  },
  {
    title: "Mentorship & Support",
    body: "Give students access to guidance and personalized support.",
    // TODO(design): Mentorship and Progress share the mentor's students screen until each has its own.
    screens: screens("mentorship", 1, "A mentor's students in Rise Classroom"),
  },
  {
    title: "Progress Tracking",
    body: "Monitor student development and understand learning outcomes.",
    screens: screens("mentorship", 1, "Each student's overall progress in Rise Classroom"),
  },
];

export function FeaturesSection() {
  return (
    <section id="features" aria-labelledby="features-title" className="font-landing">
      <GridRow innerClassName="pt-12 lg:px-10 lg:pt-[100px]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <h2 id="features-title" data-reveal="lines" className="text-[24px] leading-[30px] font-medium text-black lg:w-[232px]">
            Everything Learning Needs. One Platform.
          </h2>
          <p data-reveal="lines" className="text-[14px] leading-[18px] text-text-secondary lg:mt-[3px] lg:mr-[41px] lg:w-[282px]">
            One connected space for managing learning, delivering lessons, supporting students, and tracking
            progress.
          </p>
        </div>
        <div className="mt-10 pb-12 lg:mt-[84px] lg:pb-0">
          <FeaturesShowcase features={FEATURES} />
        </div>
      </GridRow>
    </section>
  );
}
