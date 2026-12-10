import Image from "next/image";
import type { ComponentType, SVGProps } from "react";

import { GridRow } from "@/components/landing/GridRow";
import { LayersIcon, PeopleIcon, ProgressIcon } from "@/components/landing/LandingIcons";
import { cn } from "@/lib/utils";

const VALUES: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: [string, string];
  body: string;
  glow: string;
}[] = [
  {
    icon: LayersIcon,
    glow: "value-structured",
    title: ["Structured", "Learning."],
    body: "Bring learning structure together. Organize cohorts, manage tracks, and connect lessons and resources to students.",
  },
  {
    icon: PeopleIcon,
    glow: "value-connected",
    title: ["Keep Everyone", "Connected."],
    body: "Give instructors and students one shared space to teach, learn, access materials, and stay connected.",
  },
  {
    icon: ProgressIcon,
    glow: "value-progress",
    title: ["Make progress", "visible."],
    body: "Make learning progress clear. Track assignments, goals, and feedback so everyone knows what comes next.",
  },
];

/** The statement, the three things Rise does, and the advantage line. */
export function ValuesSection() {
  return (
    <section id="features-intro" aria-label="Why Rise Classroom" className="font-landing">
      <GridRow innerClassName="py-10 lg:px-10 lg:py-[60px]">
        {/* Brightens word by word, into the design's grey and black, as you scroll through it. */}
        <p data-reveal="fill" className="max-w-[566px] text-[20px] leading-6 font-medium text-landing-ink">
          <span className="text-landing-mute">
            Learning deserves better systems.
          </span>{" "}
          Rise Classroom brings people, tools, and learning experiences together to make education more
          connected, structured, and impactful.
        </p>
      </GridRow>

      {/* The columns run edge to edge between the grid lines, split by full-height dividers. */}
      <GridRow>
        <ul data-reveal-group className="grid sm:grid-cols-3">
          {VALUES.map(({ icon: Icon, title, body, glow }, index) => (
            <li
              key={body}
              data-reveal-item
              data-value
              className={cn(
                "relative isolate flex flex-col gap-6 py-10 sm:gap-[140px] sm:px-6 lg:px-10 lg:pt-[60px] lg:pb-10",
                index < VALUES.length - 1 && "border-b border-landing-line sm:border-r sm:border-b-0",
              )}
            >
              {/* Lit up on hover by valueGlow() in motion/interactions.ts. */}
              <span
                aria-hidden
                data-value-glow
                className="pointer-events-none absolute inset-0 -z-10 overflow-hidden opacity-0"
              >
                <Image src={`/landing/v2/gradients/${glow}.webp`} alt="" fill sizes="360px" loading="eager" unoptimized className="object-cover" />
                <span className="landing-grain" />
              </span>
              <Icon className="size-8 text-text-primary" />
              <div className="flex flex-col gap-3">
                <h3 className="text-[20px] leading-[26px] font-medium text-text-primary">
                  {title[0]}{" "}
                  <br />
                  {title[1]}
                </h3>
                <p className="text-[14px] leading-5 text-text-secondary">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </GridRow>

      <GridRow innerClassName="px-2 py-12 lg:py-[80px]">
        <div className="mx-auto flex max-w-[643px] flex-col gap-3 text-center">
          <p data-reveal="lines" className="text-[14px] leading-5 font-medium text-text-primary">
            THE RISE CLASSROOM ADVANTAGE
          </p>
          <h2 data-reveal="lines" className="text-[26px] leading-8 font-medium text-black sm:text-[32px] sm:leading-[38px]">
            More time creating meaningful <br className="hidden sm:block" />
            experiences. <span className="text-text-muted">Less time managing the process.</span>
          </h2>
        </div>
      </GridRow>
    </section>
  );
}
