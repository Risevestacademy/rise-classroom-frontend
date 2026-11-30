"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";

import { useInstructorNav } from "@/components/instructor-dashboard/InstructorNavContext";
import { useDialogOpen, useStored } from "@/components/tour/guide-state";
import { Spotlight } from "@/components/tour/Spotlight";
import { Button } from "@/components/ui/button";
import { curriculumApis } from "@/features/curriculum/api";
import type { Curriculum, CurriculumModule } from "@/features/curriculum/types";
import { track } from "@/lib/analytics/track";
import {
  currentItem,
  guidePage,
  guideStep,
  pageCurriculumId,
  setupItems,
  setupProgress,
  type GuideAction,
  type SetupItem,
  type SetupProgress,
} from "@/lib/instructor-setup";
import { sessionQuery } from "@/lib/session-query";
import { cn } from "@/lib/utils";

const api = curriculumApis.instructor;

/* ---------------------------------------------------------------- context */

type InstructorSetupValue = {
  /* There's a curriculum still to set up and the guide wasn't skipped. */
  checklistVisible: boolean;
  curriculum: Curriculum | null;
  progress: SetupProgress | null;
  guiding: boolean;
  start: () => void;
  skip: () => void;
};

const InstructorSetupContext = React.createContext<InstructorSetupValue | null>(null);

/*
 * The one-time guide to getting a curriculum in front of students. It's
 * offered on the dashboard until a curriculum has a published, unlocked
 * module. Progress is read from the curriculum's data, so steps done without
 * the guide count too. It follows whichever curriculum the instructor opens,
 * starting with their first.
 */
export function InstructorSetupProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const userId = useQuery(sessionQuery()).data?.user.id ?? null;
  const [status, setStatus] = useStored("local", userId && `instructor-setup:${userId}`);
  const [guide, setGuide] = useStored("session", userId && `instructor-setup-guide:${userId}`);
  const active = Boolean(userId) && status === null;

  const curricula = useQuery({ ...api.queries.list(), enabled: active });

  /* The curriculum on screen, else the last one opened, else the first. */
  const onScreenId = pageCurriculumId(guidePage(pathname, null));
  const [lastId, setLastId] = React.useState<string | null>(null);
  if (onScreenId && onScreenId !== lastId) setLastId(onScreenId);
  const list = curricula.data ?? [];
  const curriculum =
    list.find((c) => c.id === (onScreenId ?? lastId)) ?? list[0] ?? null;

  const modules = useQuery({
    ...api.queries.modules(curriculum?.id ?? ""),
    enabled: active && Boolean(curriculum),
  });
  const progress =
    curriculum && modules.isSuccess
      ? setupProgress(curriculum.publishStatus, modules.data)
      : null;
  const allDone = progress !== null && currentItem(progress) === null;
  const guiding = active && curricula.isSuccess && guide === "1";

  /* A curriculum that went live without the guide doesn't need it. */
  const settledWithoutGuide = active && allDone && !guiding;
  React.useEffect(() => {
    if (settledWithoutGuide) setStatus("done");
  }, [settledWithoutGuide, setStatus]);

  const finish = React.useCallback(() => {
    track("instructor_setup_finished");
    setStatus("done");
    setGuide(null);
  }, [setStatus, setGuide]);

  const value: InstructorSetupValue = {
    checklistVisible: active && progress !== null && !allDone,
    curriculum,
    progress,
    guiding,
    start: () => {
      track("instructor_setup_started");
      setGuide("1");
    },
    skip: () => {
      track("instructor_setup_skipped");
      setStatus("dismissed");
      setGuide(null);
    },
  };

  return (
    <InstructorSetupContext.Provider value={value}>
      {children}
      {guiding && curriculum && modules.isSuccess && progress && (
        /* The curriculum page keeps its tab in the URL, which is only known
           in the browser. */
        <React.Suspense fallback={null}>
          <GuideSpotlight
            curriculumId={curriculum.id}
            modules={modules.data}
            progress={progress}
            onPause={() => {
              track("instructor_setup_paused");
              setGuide(null);
            }}
            onFinish={finish}
          />
        </React.Suspense>
      )}
    </InstructorSetupContext.Provider>
  );
}

function GuideSpotlight({
  curriculumId,
  modules,
  progress,
  onPause,
  onFinish,
}: {
  curriculumId: string;
  modules: CurriculumModule[];
  progress: SetupProgress;
  onPause: () => void;
  onFinish: () => void;
}) {
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  const page = guidePage(pathname, tab);
  const dialogOpen = useDialogOpen();

  /* Where the guide is within the module form. Starts over on each page. */
  const [form, setForm] = React.useState({ path: "", step: 0 });
  const formAt = form.path === pathname ? form.step : 0;

  const step = guideStep(page, curriculumId, modules, progress, formAt);

  /* On small screens the sidebar is a closed menu, so it's opened for a step
     that points at one of its links. */
  const { setOpen: setSidebarOpen } = useInstructorNav();
  const sidebarStep = Boolean(step.target?.startsWith("nav:")) && !dialogOpen;
  React.useEffect(() => {
    if (sidebarStep && window.matchMedia("(max-width: 1023px)").matches) {
      setSidebarOpen(true);
    }
  }, [sidebarStep, step.target, setSidebarOpen]);

  const act = (action: GuideAction) => {
    if (action === "form-next") setForm({ path: pathname, step: formAt + 1 });
    else if (action === "form-back") setForm({ path: pathname, step: Math.max(0, formAt - 1) });
    else onFinish();
  };

  if (dialogOpen) return null;

  return (
    <Spotlight
      target={step.target}
      title={step.title}
      body={step.body}
      index={step.item ? setupItems.indexOf(step.item) : setupItems.length - 1}
      count={setupItems.length}
      interactive={step.interactive}
      onClose={onPause}
      onNext={step.next && (() => act(step.next!.action))}
      onBack={step.back && (() => act(step.back!))}
      nextLabel={step.next?.label}
    />
  );
}

/* --------------------------------------------------------------- checklist */

const checklist: Record<SetupItem, { title: string; description: string }> = {
  module: {
    title: "Add a module",
    description: "One topic or week of teaching, with its own lessons and assignments.",
  },
  lessons: {
    title: "Add its lessons",
    description: "What students work through, each with an optional class video and files.",
  },
  "publish-module": {
    title: "Publish the module",
    description: "Modules start as drafts. Publish one when its lessons are ready.",
  },
  curriculum: {
    title: "Publish the curriculum",
    description: "Nothing in it shows to students until the curriculum is published.",
  },
  unlock: {
    title: "Unlock it for students",
    description: "Open the module, and its lessons, to the students on your track.",
  },
};

/* The dashboard card that offers the guide, with what's done so far. */
export function InstructorSetupChecklist() {
  const setup = React.useContext(InstructorSetupContext);
  if (!setup?.checklistVisible || !setup.progress || !setup.curriculum) return null;

  const { progress, curriculum } = setup;
  const current = currentItem(progress);
  const started = progress.module || setup.guiding;

  return (
    <section
      aria-labelledby="instructor-setup-title"
      className="rounded-xl bg-surface-default p-6 shadow-[0_1px_3px_0_rgb(0_0_0/0.15)]"
    >
      <h2 id="instructor-setup-title" className="text-lg font-semibold text-text-primary">
        Set up your curriculum
      </h2>
      <p className="mt-1 font-work text-sm text-text-secondary">
        Get {curriculum.title} ready for your students. We&apos;ll show you where everything is.
      </p>

      <ol className="mt-5 flex flex-col gap-4">
        {setupItems.map((item, index) => {
          const complete = progress[item];
          const isCurrent = item === current;
          return (
            <li key={item} className="flex items-start gap-3">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  complete && "bg-surface-success-badge text-text-success",
                  !complete && isCurrent && "bg-brand-primary text-white",
                  !complete && !isCurrent && "bg-neutral-100 text-neutral-400",
                )}
              >
                {complete ? <Check className="size-4" aria-label="Done" /> : index + 1}
              </span>
              <div className="min-w-0">
                <p
                  className={cn(
                    "text-sm font-medium",
                    complete || isCurrent ? "text-text-primary" : "text-neutral-400",
                    complete && "line-through decoration-neutral-300",
                  )}
                >
                  {checklist[item].title}
                </p>
                <p className="mt-0.5 font-work text-xs text-text-secondary">
                  {checklist[item].description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button size="medium" onClick={setup.start}>
          {started ? "Continue setup" : "Start setup"}
        </Button>
        <Button variant="tertiary" size="medium" onClick={setup.skip}>
          Skip the guide
        </Button>
      </div>
    </section>
  );
}
