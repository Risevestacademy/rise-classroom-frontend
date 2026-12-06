import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";

import LessonsPage from "@/app/student/my-learning/page";
import LessonPage from "@/app/student/my-learning/lesson/[lessonId]/page";
import ModulePage from "@/app/student/my-learning/module/[moduleId]/page";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

const params = vi.hoisted(() => ({ lessonId: "l1", moduleId: "t1" }));

vi.mock("next/navigation", () => ({
  useParams: () => params,
  /* Leafy's tour on the page moves on to the next page with it. */
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function lock(unlocked: boolean, completed = false) {
  return { instructorUnlocked: unlocked, unlocked, completed };
}

function unlockedLesson(
  id: string,
  title: string,
  completed: boolean,
  url = "https://youtu.be/abc",
) {
  return {
    id,
    topicId: "t1",
    title,
    position: Number(id.slice(1)),
    lock: lock(true, completed),
    counts: { assignments: 0, resources: 1 },
    resources: [],
    assignments: [],
    recordings: [
      { id: `r-${id}`, lessonId: id, title: "Class recording", url },
    ],
  };
}

/* A locked lesson comes with only its title, position and counts. */
const lockedLesson = {
  id: "l3",
  title: "Colour",
  position: 3,
  publishStatus: "PUBLISHED",
  counts: { assignments: 0, resources: 0 },
};

function content(l1Completed = false) {
  return envelope([
    {
      id: "c1",
      trackId: "track-1",
      title: "Product Design",
      status: "ONGOING",
      cohort: { id: "co1", name: "Cohort 2026" },
      topics: [
        {
          id: "t1",
          curriculumId: "c1",
          title: "Visual design",
          description: "How layout guides the eye.",
          outcomes: ["Use a grid", "Pair typefaces"],
          position: 0,
          lock: lock(true),
          lessons: [
            unlockedLesson("l1", "Grids", l1Completed),
            unlockedLesson("l2", "Type", true),
            lockedLesson,
          ],
        },
        {
          id: "t2",
          title: "Prototyping",
          position: 1,
          counts: { lessons: 2, resources: 0, assignments: 0 },
          lessons: [],
        },
      ],
    },
  ]);
}

const progress = envelope([
  {
    enrollmentId: "e1",
    status: "ENROLLED",
    track: { id: "track-1", name: "Product Design", description: "" },
    progress: { completedLessons: 1, totalLessons: 3, percentage: 33 },
    currentTopic: { id: "t1", title: "Visual design" },
    currentLesson: { id: "l1", title: "Grids" },
    trackComplete: false,
  },
]);

describe("student lessons", () => {
  it("lists modules with what each one includes", async () => {
    mockApi({
      "GET /student/me/progress": progress,
      "GET /student/enrollments/e1/content": content(),
    });
    renderWithClient(<LessonsPage />);

    expect(await screen.findByText("01. Visual design")).toBeInTheDocument();
    expect(
      screen.getByText("Product Design · Cohort 2026 · 2 modules"),
    ).toBeInTheDocument();
    expect(screen.getByText("2 live class recordings")).toBeInTheDocument();
    expect(screen.getByText("3 lessons")).toBeInTheDocument();
    expect(screen.getByText("1 of 3 lessons done")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue · Lesson 1" })).toHaveAttribute(
      "href",
      "/student/my-learning/module/t1",
    );
    expect(screen.getByText("02. Prototyping")).toBeInTheDocument();
    expect(screen.getByLabelText("Locked")).toBeInTheDocument();
  });

  it("shows a module's outcomes and lessons, with locked lessons not linked", async () => {
    mockApi({
      "GET /student/me/progress": progress,
      "GET /student/enrollments/e1/content": content(),
    });
    renderWithClient(<ModulePage />);

    expect(await screen.findByRole("heading", { name: "Visual design" })).toBeInTheDocument();
    expect(screen.getByText("Use a grid")).toBeInTheDocument();
    expect(screen.getByText("1 of 3 lessons completed")).toBeInTheDocument();
    // The module sends you into a lesson instead of playing recordings itself.
    expect(screen.queryByRole("button", { name: /Play Live Class/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Continue · Lesson 1/ })).toHaveAttribute(
      "href",
      "/student/my-learning/lesson/l1",
    );
    expect(screen.getByRole("link", { name: "Grids" })).toHaveAttribute(
      "href",
      "/student/my-learning/lesson/l1",
    );
    expect(screen.getByText("Colour")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Colour" })).not.toBeInTheDocument();
  });

  it("says when a module is locked", async () => {
    params.moduleId = "t2";
    mockApi({
      "GET /student/me/progress": progress,
      "GET /student/enrollments/e1/content": content(),
    });
    renderWithClient(<ModulePage />);

    expect(await screen.findByText("This module is locked")).toBeInTheDocument();
    params.moduleId = "t1";
  });

  it("explains a locked lesson instead of crashing", async () => {
    params.lessonId = "l3";
    mockApi({
      "GET /student/me/progress": progress,
      "GET /student/enrollments/e1/content": content(),
      "GET /student/enrollments/e1/lessons/l3": envelope(lockedLesson),
    });
    renderWithClient(<LessonPage />);

    expect(await screen.findByText("This lesson is locked")).toBeInTheDocument();
    params.lessonId = "l1";
  });

  it("marks a lesson as completed through the lesson progress endpoint", async () => {
    let completed = false;
    const api = mockApi({
      "GET /student/me/progress": progress,
      "GET /student/enrollments/e1/content": () => content(completed),
      "GET /student/enrollments/e1/lessons/l1": () =>
        envelope(unlockedLesson("l1", "Grids", completed)),
      "PATCH /student/enrollments/e1/lessons/l1/progress": () => {
        completed = true;
        return envelope({ id: "p1", itemType: "LESSON", itemId: "l1", completed: true });
      },
    });
    const { user } = renderWithClient(<LessonPage />);

    await user.click(await screen.findByRole("button", { name: "Mark as completed" }));

    expect(api.bodies("PATCH /student/enrollments/e1/lessons/l1/progress")).toEqual([
      { activities: [{ id: "l1", completed: true }] },
    ]);
    expect(await screen.findByRole("link", { name: "Next lesson" })).toHaveAttribute(
      "href",
      "/student/my-learning/lesson/l2",
    );
  });

  it("moves on at once after saving, without waiting for the refetch", async () => {
    let saved = false;
    // Once saved, the refetches never answer: the page must not wait on them.
    const later = <T,>(value: T) => (saved ? new Promise<T>(() => {}) : value);
    const api = mockApi({
      "GET /student/me/progress": () => later(progress),
      "GET /student/enrollments/e1/content": () => later(content()),
      "GET /student/enrollments/e1/lessons/l1": () =>
        later(envelope(unlockedLesson("l1", "Grids", false))),
      "PATCH /student/enrollments/e1/lessons/l1/progress": () => {
        saved = true;
        return envelope({ id: "p1", itemType: "LESSON", itemId: "l1", completed: true });
      },
    });
    const { user } = renderWithClient(<LessonPage />);

    await user.click(await screen.findByRole("button", { name: "Mark as completed" }));

    expect(await screen.findByRole("link", { name: "Next lesson" })).toBeInTheDocument();
    expect(screen.getByText("2 of 3 completed")).toBeInTheDocument();
    expect(api.bodies("PATCH /student/enrollments/e1/lessons/l1/progress")).toHaveLength(1);
  });

  it("marks a lesson as completed when its video ends, previewing a frame 3s in", async () => {
    let completed = false;
    const api = mockApi({
      "GET /student/me/progress": progress,
      "GET /student/enrollments/e1/content": () => content(completed),
      "GET /student/enrollments/e1/lessons/l1": () =>
        envelope(
          unlockedLesson("l1", "Grids", completed, "https://cdn.example.com/class.mp4"),
        ),
      "PATCH /student/enrollments/e1/lessons/l1/progress": () => {
        completed = true;
        return envelope({ id: "p1", itemType: "LESSON", itemId: "l1", completed: true });
      },
    });
    const { container } = renderWithClient(<LessonPage />);

    await screen.findByRole("button", { name: "Mark as completed" });
    const video = container.querySelector("video")!;
    expect(video).toHaveAttribute("src", "https://cdn.example.com/class.mp4#t=3");

    fireEvent.ended(video);

    expect(await screen.findByRole("link", { name: "Next lesson" })).toBeInTheDocument();
    expect(api.bodies("PATCH /student/enrollments/e1/lessons/l1/progress")).toEqual([
      { activities: [{ id: "l1", completed: true }] },
    ]);
  });

  it("keeps the Completed button when there's no next lesson to open", async () => {
    params.lessonId = "l2";
    mockApi({
      "GET /student/me/progress": progress,
      "GET /student/enrollments/e1/content": content(),
      "GET /student/enrollments/e1/lessons/l2": envelope(unlockedLesson("l2", "Type", true)),
    });
    renderWithClient(<LessonPage />);

    expect(await screen.findByRole("button", { name: "Completed" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByRole("link", { name: "Next lesson" })).not.toBeInTheDocument();
    params.lessonId = "l1";
  });
});
