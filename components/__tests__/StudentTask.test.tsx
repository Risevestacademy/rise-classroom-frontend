import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";

import StudentTaskPage from "@/app/student/assignments/tasks/[taskId]/page";
import { envelope, mockApi, renderWithClient } from "@/test/utils";

vi.mock("next/navigation", () => ({
  useParams: () => ({ taskId: "w1" }),
}));

function task(overrides: Record<string, unknown> = {}) {
  return {
    id: "w1",
    title: "Build a REST API",
    description: "Express + Prisma, with tests",
    dueDate: "2099-01-15T17:00:00.000Z",
    status: "PENDING",
    submissionLink: null,
    submittedAt: null,
    isLate: false,
    reviewedAt: null,
    feedback: null,
    topic: null,
    instructor: { id: "m1", name: "Tunde Bello" },
    ...overrides,
  };
}

/* Each POST returns the task as the API would leave it, and later reads see that too. */
function renderPage(initial: unknown, routes: Record<string, unknown> = {}) {
  let current = initial;
  const updating = Object.fromEntries(
    Object.entries(routes).map(([key, next]) => [
      key,
      () => {
        current = next;
        return envelope(next);
      },
    ]),
  );
  const api = mockApi({
    "GET /student/weekly-tasks/w1": () => envelope(current),
    ...updating,
  });
  return { ...renderWithClient(<StudentTaskPage />), api };
}

describe("student weekly task page", () => {
  it("shows the brief and who assigned it", async () => {
    renderPage(task());

    expect(await screen.findByRole("heading", { name: "Build a REST API" })).toBeInTheDocument();
    expect(screen.getByText("Express + Prisma, with tests")).toBeInTheDocument();
    expect(screen.getByText("From Tunde Bello")).toBeInTheDocument();
    expect(screen.getByText("Not started")).toBeInTheDocument();
  });

  it("submits a link after the student confirms it", async () => {
    const { user, api } = renderPage(task(), {
      "POST /student/weekly-tasks/w1/submit": task({
        status: "SUBMITTED",
        submissionLink: "https://github.com/ada/rest-api",
        submittedAt: "2026-10-02T09:00:00.000Z",
      }),
    });

    await user.type(await screen.findByPlaceholderText("https://"), "https://github.com/ada/rest-api");
    await user.click(screen.getByRole("button", { name: "Submit task" }));
    const dialog = await screen.findByRole("dialog", { name: "Submit this assignment?" });
    expect(within(dialog).getByText(/change your link until it's reviewed/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Submit" }));

    await vi.waitFor(() =>
      expect(api.bodies("POST /student/weekly-tasks/w1/submit")).toEqual([
        { submissionLink: "https://github.com/ada/rest-api" },
      ]),
    );
    expect(await screen.findByText("Awaiting review")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Update submission" })).toBeDisabled();
  });

  it("marks a pending task as in progress", async () => {
    const { user, api } = renderPage(task(), {
      "POST /student/weekly-tasks/w1/start": task({ status: "IN_PROGRESS" }),
    });

    await user.click(await screen.findByRole("button", { name: "Mark as in progress" }));

    await vi.waitFor(() =>
      expect(api.urls("POST /student/weekly-tasks/w1/start")).toHaveLength(1),
    );
    expect(await screen.findByText("In progress")).toBeInTheDocument();
  });

  it("shows the reviewer's request for changes and lets the student resubmit", async () => {
    renderPage(
      task({
        status: "IN_PROGRESS",
        feedback: "Add input validation",
        submissionLink: "https://github.com/ada/rest-api",
      }),
    );

    expect(await screen.findByText("Tunde Bello asked for changes")).toBeInTheDocument();
    expect(screen.getByText("Add input validation")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("https://")).toHaveValue("https://github.com/ada/rest-api");
  });

  it("shows a reviewed task read-only with its feedback", async () => {
    renderPage(
      task({
        status: "REVIEWED",
        submissionLink: "https://github.com/ada/rest-api",
        submittedAt: "2026-10-02T09:00:00.000Z",
        reviewedAt: "2026-10-03T09:00:00.000Z",
        feedback: "Great work",
      }),
    );

    expect(await screen.findByText("Approved")).toBeInTheDocument();
    expect(screen.getByText("Great work")).toBeInTheDocument();
    expect(screen.getByText("https://github.com/ada/rest-api")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("https://")).not.toBeInTheDocument();
  });

  it("lets the student submit a missed task late", async () => {
    renderPage(task({ status: "OVERDUE", dueDate: "2020-01-01T00:00:00.000Z" }));

    expect(await screen.findByText("Missed")).toBeInTheDocument();
    expect(screen.getByText(/it will be marked late/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText("https://")).toBeInTheDocument();
  });
});
