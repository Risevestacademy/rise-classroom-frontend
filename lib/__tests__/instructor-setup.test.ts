import { describe, expect, it } from "vitest";

import type { CurriculumModule } from "@/features/curriculum/types";
import {
  currentItem,
  guidePage,
  guideStep,
  setupProgress,
  type GuidePage,
} from "@/lib/instructor-setup";

function module(
  id: string,
  { lessons = 0, status = "DRAFT", unlocked = false }: Partial<{
    lessons: number;
    status: CurriculumModule["status"];
    unlocked: boolean;
  }> = {},
): CurriculumModule {
  return {
    id,
    curriculumId: "c1",
    title: `Module ${id}`,
    description: "",
    status,
    outcomes: [],
    resources: [],
    lessons: Array.from({ length: lessons }, (_, i) => ({
      id: `${id}-l${i}`,
      topic: "",
      title: `Lesson ${i + 1}`,
      description: "",
      recordingLink: "",
      resources: [],
    })),
    assignments: [],
    unlocked,
    coverImage: null,
    liveClassRecordings: [],
  };
}

function stepFor(
  page: GuidePage,
  modules: CurriculumModule[],
  curriculumStatus: "DRAFT" | "PUBLISHED" = "DRAFT",
  formAt = 0,
) {
  return guideStep(page, "c1", modules, setupProgress(curriculumStatus, modules), formAt);
}

const detail = (tab: string): GuidePage => ({ kind: "detail", curriculumId: "c1", tab });
const modulePage = (moduleId: string): GuidePage => ({
  kind: "module",
  curriculumId: "c1",
  moduleId,
});

describe("guidePage", () => {
  it("reads each curriculum route", () => {
    expect(guidePage("/instructor/dashboard", null)).toEqual({ kind: "elsewhere" });
    expect(guidePage("/instructor/curriculum", null)).toEqual({ kind: "list" });
    expect(guidePage("/instructor/curriculum/c1", null)).toEqual(detail("overview"));
    expect(guidePage("/instructor/curriculum/c1", "settings")).toEqual(detail("settings"));
    expect(guidePage("/instructor/curriculum/c1/modules/new", null)).toEqual({
      kind: "new-module",
      curriculumId: "c1",
    });
    expect(guidePage("/instructor/curriculum/c1/modules/m1", null)).toEqual(modulePage("m1"));
    expect(guidePage("/instructor/curriculum/c1/modules/m1/edit", null)).toEqual({
      kind: "edit-module",
      curriculumId: "c1",
      moduleId: "m1",
    });
  });
});

describe("setupProgress", () => {
  it("goes module, lessons, publish module, publish curriculum, unlock", () => {
    expect(currentItem(setupProgress("DRAFT", []))).toBe("module");
    expect(currentItem(setupProgress("DRAFT", [module("m1")]))).toBe("lessons");
    expect(currentItem(setupProgress("DRAFT", [module("m1", { lessons: 2 })]))).toBe(
      "publish-module",
    );
    const published = module("m1", { lessons: 2, status: "PUBLISHED" });
    expect(currentItem(setupProgress("DRAFT", [published]))).toBe("curriculum");
    expect(currentItem(setupProgress("PUBLISHED", [published]))).toBe("unlock");
    expect(
      currentItem(setupProgress("PUBLISHED", [{ ...published, unlocked: true }])),
    ).toBeNull();
  });

  it("doesn't count an unlocked draft as open to students", () => {
    const progress = setupProgress("PUBLISHED", [module("m1", { unlocked: true })]);
    expect(progress.unlock).toBe(false);
  });
});

describe("guideStep", () => {
  it("walks to the Modules tab, then Add Module", () => {
    expect(stepFor({ kind: "elsewhere" }, []).target).toBe("nav:/instructor/curriculum");
    expect(stepFor({ kind: "list" }, []).target).toBe("open-curriculum:c1");
    expect(stepFor(detail("overview"), []).target).toBe("tab:modules");
    expect(stepFor(detail("modules"), []).target).toBe("add-module");
  });

  it("explains the module form a field at a time", () => {
    const page: GuidePage = { kind: "new-module", curriculumId: "c1" };
    expect(stepFor(page, [], "DRAFT", 0)).toMatchObject({
      target: "module-details",
      next: { action: "form-next" },
      back: undefined,
    });
    expect(stepFor(page, [], "DRAFT", 1).target).toBe("module-lessons");
    expect(stepFor(page, [], "DRAFT", 9)).toMatchObject({
      target: "module-submit",
      next: undefined,
      back: "form-back",
    });
  });

  it("sends a module without lessons to its editor, preferring the one on screen", () => {
    const modules = [module("m1"), module("m2")];
    expect(stepFor(detail("modules"), modules).target).toBe("module:m1");
    expect(stepFor(modulePage("m2"), modules).target).toBe("edit-module");
    expect(
      stepFor({ kind: "edit-module", curriculumId: "c1", moduleId: "m2" }, modules).target,
    ).toBe("module-lessons");
  });

  it("publishes the module from its Change Status menu", () => {
    const modules = [module("m1", { lessons: 1 })];
    expect(stepFor(detail("modules"), modules).target).toBe("module:m1");
    expect(stepFor(modulePage("m1"), modules)).toMatchObject({
      item: "publish-module",
      target: "module-status",
    });
  });

  it("publishes the curriculum from Settings", () => {
    const modules = [module("m1", { lessons: 1, status: "PUBLISHED" })];
    expect(stepFor(modulePage("m1"), modules).target).toBe("nav:/instructor/curriculum");
    expect(stepFor(detail("modules"), modules).target).toBe("tab:settings");
    expect(stepFor(detail("settings"), modules).target).toBe("curriculum-status");
  });

  it("unlocks the published module, then signs off on its lessons", () => {
    const published = module("m1", { lessons: 1, status: "PUBLISHED" });
    expect(stepFor(modulePage("m1"), [published], "PUBLISHED")).toMatchObject({
      item: "unlock",
      target: "module-access",
    });

    const unlocked = { ...published, unlocked: true };
    expect(stepFor(modulePage("m1"), [unlocked], "PUBLISHED")).toMatchObject({
      item: null,
      target: "module-lessons-card",
      next: { action: "finish", label: "Done" },
    });
    expect(stepFor({ kind: "elsewhere" }, [unlocked], "PUBLISHED").target).toBeNull();
  });
});
