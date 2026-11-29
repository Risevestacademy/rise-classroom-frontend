/*
 * The instructor setup guide: how to get a curriculum in front of students.
 * An admin creates the curriculum; the instructor fills it with modules and
 * lessons, publishes it, then unlocks modules for the students on the track.
 * Students only see a module once the module and the curriculum are both
 * published and the module is unlocked.
 */

import type { CurriculumModule, ModuleStatus } from "@/features/curriculum/types";

export type SetupItem = "module" | "lessons" | "publish-module" | "curriculum" | "unlock";

export const setupItems: SetupItem[] = [
  "module",
  "lessons",
  "publish-module",
  "curriculum",
  "unlock",
];

export type SetupProgress = Record<SetupItem, boolean>;

/* What's done, read from the curriculum being set up and its modules. */
export function setupProgress(
  curriculumStatus: ModuleStatus,
  modules: CurriculumModule[],
): SetupProgress {
  return {
    module: modules.length > 0,
    lessons: modules.some((m) => m.lessons.length > 0),
    "publish-module": modules.some((m) => m.status === "PUBLISHED"),
    curriculum: curriculumStatus === "PUBLISHED",
    unlock: modules.some((m) => m.status === "PUBLISHED" && m.unlocked),
  };
}

/* The first task still to do, or null once everything is. */
export function currentItem(progress: SetupProgress): SetupItem | null {
  return setupItems.find((item) => !progress[item]) ?? null;
}

const base = "/instructor/curriculum";

/* Where the instructor is, as far as the guide cares. */
export type GuidePage =
  | { kind: "elsewhere" }
  | { kind: "list" }
  | { kind: "detail"; curriculumId: string; tab: string }
  | { kind: "new-module"; curriculumId: string }
  | { kind: "module"; curriculumId: string; moduleId: string }
  | { kind: "edit-module"; curriculumId: string; moduleId: string };

/* `tab` is the curriculum page's `?tab=`, which opens on Overview. */
export function guidePage(pathname: string, tab: string | null): GuidePage {
  if (pathname === base) return { kind: "list" };
  if (!pathname.startsWith(`${base}/`)) return { kind: "elsewhere" };
  const [curriculumId, section, moduleId, action] = pathname
    .slice(base.length + 1)
    .split("/");
  if (!curriculumId) return { kind: "list" };
  if (!section) return { kind: "detail", curriculumId, tab: tab ?? "overview" };
  if (section === "modules" && moduleId === "new") {
    return { kind: "new-module", curriculumId };
  }
  if (section === "modules" && moduleId) {
    return action === "edit"
      ? { kind: "edit-module", curriculumId, moduleId }
      : { kind: "module", curriculumId, moduleId };
  }
  /* Assignment and resource pages: back to the curriculum from here. */
  return { kind: "detail", curriculumId, tab: "" };
}

/* The curriculum a curriculum page belongs to, if it's one. */
export function pageCurriculumId(page: GuidePage): string | null {
  return "curriculumId" in page ? page.curriculumId : null;
}

export type GuideAction = "form-next" | "form-back" | "finish";

export type GuideStep = {
  /* Null once every task is done and the guide is signing off. */
  item: SetupItem | null;
  /* The `data-tour` value to light up. Null centres the card. */
  target: string | null;
  title: string;
  body: string;
  /* The instructor does the thing being explained, so the page stays usable. */
  interactive: boolean;
  next?: { action: GuideAction; label: string };
  back?: GuideAction;
};

type FormStep = Pick<GuideStep, "target" | "title" | "body">;

const formSteps: Record<"details" | "lessons" | "assignments" | "draft", FormStep> = {
  details: {
    target: "module-details",
    title: "Name the module",
    body: "Give it a title and a short introduction. Students see both on the module page.",
  },
  lessons: {
    target: "module-lessons",
    title: "Add its lessons",
    body: "Each lesson has a title, and can have a class video link and files. Click Add lesson for each one the module needs.",
  },
  assignments: {
    target: "module-assignments",
    title: "Add assignments if you need them",
    body: "Practical work that helps students apply the lessons. You can add these later too.",
  },
  draft: {
    target: "module-draft",
    title: "Keep it as a draft for now",
    body: "Drafts are hidden from students. Leave this ticked while you build, and publish the module when it's ready.",
  },
};

const newModuleForm: FormStep[] = [
  formSteps.details,
  formSteps.lessons,
  formSteps.assignments,
  formSteps.draft,
  {
    target: "module-submit",
    title: "Create the module",
    body: "When it looks right, click Create Module.",
  },
];

const editModuleForm: FormStep[] = [
  formSteps.lessons,
  {
    target: "module-submit",
    title: "Save your lessons",
    body: "Click Save changes. Lessons in a draft module stay hidden until you publish it.",
  },
];

function formStep(steps: FormStep[], at: number, item: SetupItem): GuideStep {
  const index = Math.min(at, steps.length - 1);
  const last = index === steps.length - 1;
  return {
    item,
    interactive: true,
    ...steps[index]!,
    next: last ? undefined : { action: "form-next", label: "Next" },
    back: index > 0 ? "form-back" : undefined,
  };
}

/* What each task says while the instructor is still on the way to it. */
const intros: Record<SetupItem, { title: string; body: string }> = {
  module: {
    title: "Start with your curriculum",
    body: "Your admin set up a curriculum for each track you teach. You fill it with modules and lessons.",
  },
  lessons: {
    title: "Now add lessons",
    body: "Your module needs lessons before students have anything to work through.",
  },
  "publish-module": {
    title: "Publish your module",
    body: "New modules start as drafts, which students can't see.",
  },
  curriculum: {
    title: "Publish the curriculum",
    body: "Students can't see any of the curriculum until it's published, even its published modules.",
  },
  unlock: {
    title: "Open it to students",
    body: "Published modules stay locked until you unlock them for the students on the track.",
  },
};

type Destination = { tab: string } | { moduleId: string };

/* One step closer to where a task is done, or null when already there.
   From a module's own pages the way back is through the Curriculum link. */
function routeTo(
  page: GuidePage,
  curriculumId: string,
  destination: Destination,
  item: SetupItem,
): GuideStep | null {
  const intro = intros[item];
  const step = (target: string, body: string): GuideStep => ({
    item,
    interactive: true,
    target,
    title: intro.title,
    body: `${intro.body} ${body}`,
  });

  if (page.kind === "list") {
    return step(`open-curriculum:${curriculumId}`, "Click View curriculum.");
  }
  if (page.kind === "detail") {
    if ("tab" in destination) {
      if (page.tab === destination.tab) return null;
      return step(
        `tab:${destination.tab}`,
        `Open the ${destination.tab === "settings" ? "Settings" : "Modules"} tab.`,
      );
    }
    if (page.tab !== "modules") return step("tab:modules", "Open the Modules tab.");
    return step(`module:${destination.moduleId}`, "Click the module's name to open it.");
  }
  if (
    "moduleId" in destination &&
    page.kind === "module" &&
    page.moduleId === destination.moduleId
  ) {
    return null;
  }
  return step(`nav:${base}`, "Open Curriculum.");
}

/* The module a task is about: the one on screen if it fits, else the first that does. */
function pickModule(
  page: GuidePage,
  modules: CurriculumModule[],
  ...preferences: ((m: CurriculumModule) => boolean)[]
): CurriculumModule | undefined {
  const onScreen =
    page.kind === "module" || page.kind === "edit-module"
      ? modules.find((m) => m.id === page.moduleId)
      : undefined;
  for (const fits of preferences) {
    if (onScreen && fits(onScreen)) return onScreen;
    const first = modules.find(fits);
    if (first) return first;
  }
  return undefined;
}

/* What the guide points at now, given the page the instructor is on. */
export function guideStep(
  page: GuidePage,
  curriculumId: string,
  modules: CurriculumModule[],
  progress: SetupProgress,
  formAt: number,
): GuideStep {
  const item = currentItem(progress);

  /* The module form explains itself whatever the task, since it's where
     modules and lessons are made. */
  if (page.kind === "new-module") {
    return formStep(newModuleForm, formAt, item ?? "module");
  }

  if (item === "module") {
    return (
      routeTo(page, curriculumId, { tab: "modules" }, item) ?? {
        item,
        interactive: true,
        target: "add-module",
        title: "Add your first module",
        body: "A module is one topic or week of teaching, with its own lessons and assignments. Click Add Module.",
      }
    );
  }

  if (item === "lessons") {
    const target = pickModule(page, modules, (m) => m.lessons.length === 0)!;
    if (page.kind === "edit-module" && page.moduleId === target.id) {
      return formStep(editModuleForm, formAt, item);
    }
    return (
      routeTo(page, curriculumId, { moduleId: target.id }, item) ?? {
        item,
        interactive: true,
        target: "edit-module",
        title: "Add lessons",
        body: "This module has no lessons yet. Click Edit module to add them.",
      }
    );
  }

  if (item === "publish-module") {
    const target = pickModule(
      page,
      modules,
      (m) => m.status === "DRAFT" && m.lessons.length > 0,
      (m) => m.status === "DRAFT",
    )!;
    if (page.kind === "edit-module" && page.moduleId === target.id) {
      return {
        item,
        interactive: true,
        target: "module-draft",
        title: "Publish the module",
        body: "Untick Keep as draft, then click Save changes.",
      };
    }
    return (
      routeTo(page, curriculumId, { moduleId: target.id }, item) ?? {
        item,
        interactive: true,
        target: "module-status",
        title: "Publish the module",
        body: "Click Change Status and choose Published when its lessons are ready.",
      }
    );
  }

  if (item === "curriculum") {
    return (
      routeTo(page, curriculumId, { tab: "settings" }, item) ?? {
        item,
        interactive: true,
        target: "curriculum-status",
        title: "Publish the curriculum",
        body: "Choose Published under Curriculum status. It saves straight away.",
      }
    );
  }

  if (item === "unlock") {
    const target = pickModule(
      page,
      modules,
      (m) => m.status === "PUBLISHED" && !m.unlocked,
    )!;
    return (
      routeTo(page, curriculumId, { moduleId: target.id }, item) ?? {
        item,
        interactive: true,
        target: "module-access",
        title: "Unlock it for students",
        body: "Click Locked to open the module to every student on the track. Its lessons open with it.",
      }
    );
  }

  /* Everything's done. On a module page, one last word on lessons. */
  if (page.kind === "module") {
    return {
      item: null,
      interactive: false,
      target: "module-lessons-card",
      title: "Release lessons when you're ready",
      body: "Lock or unlock any lesson from its own button, for example to release them week by week. Lessons you add later start locked.",
      next: { action: "finish", label: "Done" },
    };
  }
  return {
    item: null,
    interactive: false,
    target: null,
    title: "Your curriculum is live",
    body: "Students on the track can now open your published, unlocked modules. Add modules and lessons any time.",
    next: { action: "finish", label: "Done" },
  };
}
