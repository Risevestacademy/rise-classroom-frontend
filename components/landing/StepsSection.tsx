import type { ReactNode } from "react";

import { GridRow } from "@/components/landing/GridRow";
import { CreateVisual, InviteVisual, RequestAccessVisual, SetupVisual } from "@/components/landing/StepVisuals";
import { cn } from "@/lib/utils";

function StepCard({ visual, title, body, wide = false }: { visual: ReactNode; title: string; body: ReactNode; wide?: boolean }) {
  return (
    <li
      data-reveal-item
      className={cn(
        "flex flex-col rounded-[12px] border border-border-default bg-white p-2 transition-[translate,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[0_18px_40px_rgb(8_13_56/0.08)]",
        wide ? "gap-10 pb-[23px] lg:w-[586px]" : "gap-6 pb-[23px] lg:w-[292px] lg:gap-9",
      )}
    >
      {visual}
      <div className="flex flex-col gap-1 px-px">
        <h3 className="font-landing text-[16px] leading-6 font-medium text-black">{title}</h3>
        <p className={cn("font-work text-[14px] leading-5 text-text-secondary", !wide && "max-w-[262px]")}>{body}</p>
      </div>
    </li>
  );
}

export function StepsSection() {
  return (
    <section id="how-it-works" aria-labelledby="how-title">
      <GridRow innerClassName="px-0 pt-12 pb-10 lg:pt-[100px] lg:pb-[29px]">
        <h2
          id="how-title"
          data-reveal="lines"
          className="mx-auto max-w-[643px] text-center font-landing text-[26px] leading-8 font-medium text-black sm:text-[32px] sm:leading-[38px]"
        >
          <span className="text-text-muted">Built for everyone shaping</span>{" "}
          <br />
          the future of learning.
        </h2>

        <ul data-reveal-group className="mt-10 flex flex-col items-center gap-2 lg:mt-[56px] lg:gap-5">
          <li className="contents">
            <ul className="grid w-full max-w-[892px] gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <StepCard
                visual={<RequestAccessVisual />}
                title="Request access"
                body={
                  <>
                    Submit your application to get{" "}
                    <br />
                    access to Rise Classroom.
                  </>
                }
              />
              <StepCard
                visual={<SetupVisual />}
                title="Set up your workspace"
                body="Once approved, configure your learning environment and organize your programs."
              />
              <StepCard
                visual={<InviteVisual />}
                title="Bring your people together"
                body="Invite students, add instructors, and connect mentors to your learning space."
              />
            </ul>
          </li>
          <StepCard
            wide
            visual={<CreateVisual />}
            title="Deliver and manage learning"
            body="Share lessons, host live sessions, manage assignments, provide feedback and track student progress."
          />
        </ul>
      </GridRow>
    </section>
  );
}
