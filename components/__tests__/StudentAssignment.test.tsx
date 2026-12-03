import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";

import StudentAssignmentPage from "@/app/student/assignments/[assignmentId]/page";
import { envelope, mockApi, renderWithClient, reply } from "@/test/utils";

vi.mock("next/navigation", () => ({
  useParams: () => ({ assignmentId: "a1" }),
}));

const assignment = {
  id: "a1",
  lessonId: "l1",
  title: "Grid study",
  description: "Lay out a landing page on a 12-column grid",
  instructions: { description: "Share a view-only Figma link", guidelines: [] },
  dueAt: "2099-01-15T17:00:00.000Z",
  submissionType: "LINK",
  attachments: [
    {
      id: "f1",
      title: "Grid brief",
      mimeType: "application/pdf",
      downloadUrl: "https://example.com/briefs/grid-brief.pdf",
    },
  ],
};

function submission(overrides: Record<string, unknown> = {}) {
  return {
    id: "s1",
    assignmentId: "a1",
    enrollmentId: "e1",
    submissionType: "LINK",
    linkUrl: "https://figma.com/file/draft",
    status: "DRAFT",
    updatedAt: "2026-10-01T10:00:00.000Z",
    ...overrides,
  };
}

function renderPage(
  routes: Record<string, unknown>,
  current: unknown = null,
) {
  const api = mockApi({
    "GET /student/assignments/a1": envelope(assignment),
    "GET /student/assignments/a1/submission": envelope(current),
    ...routes,
  });
  return { ...renderWithClient(<StudentAssignmentPage />), api };
}

describe("student assignment page", () => {
  it("shows the brief with its instructions and resources", async () => {
    renderPage({});

    expect(await screen.findByRole("heading", { name: "Grid study" })).toBeInTheDocument();
    expect(screen.getByText("Share a view-only Figma link")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Grid brief/ })).toHaveAttribute(
      "href",
      "https://example.com/briefs/grid-brief.pdf",
    );
    expect(screen.getByText("Not started")).toBeInTheDocument();
  });

  it("saves a link as a draft, then submits it", async () => {
    const saved: unknown[] = [];
    const { user, api } = renderPage({
      "POST /student/assignments/a1/submission": (body: unknown) => {
        saved.push(body);
        return envelope(submission({ linkUrl: "https://figma.com/file/grid" }));
      },
      "POST /student/assignments/a1/submit": envelope(
        submission({ status: "SUBMITTED" }),
      ),
    });

    const input = await screen.findByPlaceholderText("https://");
    await user.type(input, "https://figma.com/file/grid");
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await user.click(
      within(await screen.findByRole("dialog", { name: "Save as a draft?" })).getByRole(
        "button",
        { name: "Save draft" },
      ),
    );

    await vi.waitFor(() =>
      expect(saved).toEqual([
        { submissionType: "LINK", linkUrl: "https://figma.com/file/grid" },
      ]),
    );

    await user.click(screen.getByRole("button", { name: "Submit assignment" }));
    await user.click(
      within(await screen.findByRole("dialog", { name: "Submit this assignment?" })).getByRole(
        "button",
        { name: "Submit" },
      ),
    );
    await vi.waitFor(() =>
      expect(api.urls("POST /student/assignments/a1/submit")).toHaveLength(1),
    );
    /* Nothing changed since the draft was saved, so it isn't sent again. */
    expect(saved).toHaveLength(1);
  });

  it("sends changed work with the submit, without saving a draft first", async () => {
    const submitted: unknown[] = [];
    const { user, api } = renderPage({
      "POST /student/assignments/a1/submit": (body: unknown) => {
        submitted.push(body);
        return envelope(submission({ status: "SUBMITTED" }));
      },
    });

    await user.type(await screen.findByPlaceholderText("https://"), "https://figma.com/file/grid");
    await user.click(screen.getByRole("button", { name: "Submit assignment" }));
    await user.click(
      within(await screen.findByRole("dialog", { name: "Submit this assignment?" })).getByRole(
        "button",
        { name: "Submit" },
      ),
    );

    await vi.waitFor(() =>
      expect(submitted).toEqual([{ linkUrl: "https://figma.com/file/grid" }]),
    );
    expect(api.urls("POST /student/assignments/a1/submission")).toEqual([]);
  });

  it("asks before submitting, showing the work, and sends nothing on Go back", async () => {
    const { user, api } = renderPage({
      "POST /student/assignments/a1/submit": envelope(submission({ status: "SUBMITTED" })),
    });

    await user.type(await screen.findByPlaceholderText("https://"), "https://www.figma.com/file/grid");
    await user.click(screen.getByRole("button", { name: "Submit assignment" }));

    const dialog = await screen.findByRole("dialog", { name: "Submit this assignment?" });
    expect(within(dialog).getByText("figma.com/file/grid")).toBeInTheDocument();
    expect(within(dialog).getByText(/check your link/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Go back" }));
    await vi.waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Submit this assignment?" })).not.toBeInTheDocument(),
    );
    expect(api.urls("POST /student/assignments/a1/submit")).toEqual([]);
    expect(screen.getByPlaceholderText("https://")).toHaveValue("https://www.figma.com/file/grid");
  });

  it("asks before saving a draft, and saves nothing on Go back", async () => {
    const { user, api } = renderPage({
      "POST /student/assignments/a1/submission": envelope(submission()),
    });

    await user.type(await screen.findByPlaceholderText("https://"), "https://figma.com/file/grid");
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    const dialog = await screen.findByRole("dialog", { name: "Save as a draft?" });
    expect(within(dialog).getByText("figma.com/file/grid")).toBeInTheDocument();
    expect(within(dialog).getByText(/won't see your link until you submit/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Go back" }));
    await vi.waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Save as a draft?" })).not.toBeInTheDocument(),
    );
    expect(api.urls("POST /student/assignments/a1/submission")).toEqual([]);
  });

  it("lets the student still work on a missed assignment", async () => {
    renderPage({}, submission({ status: "MISSED", linkUrl: null }));

    expect(await screen.findByText("Missed")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("https://")).toBeInTheDocument();
  });

  it("won't submit a link that isn't a web address", async () => {
    const { user } = renderPage({});

    await user.type(await screen.findByPlaceholderText("https://"), "my figma file");

    expect(screen.getByText("Enter a full link, starting with https://")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit assignment" })).toBeDisabled();
  });

  it("shows handed-in work read-only while it's being reviewed", async () => {
    renderPage(
      {},
      submission({ status: "UNDER_REVIEW", submittedAt: "2026-10-02T09:00:00.000Z" }),
    );

    /* In the header, and again beside the submission date. */
    expect(await screen.findAllByText("Under review")).toHaveLength(2);
    expect(screen.getByText("https://figma.com/file/draft")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit assignment" })).not.toBeInTheDocument();
  });

  it("marks submitted work as awaiting review beside the submission date", async () => {
    renderPage(
      {},
      submission({ status: "SUBMITTED", submittedAt: "2026-10-02T09:00:00.000Z" }),
    );

    const badge = await screen.findByText("Awaiting review");
    expect(badge.parentElement).toHaveTextContent(/^Submitted .+Awaiting review$/);
  });

  it("shows the instructor's note and lets the student resubmit when changes are requested", async () => {
    renderPage(
      {},
      submission({
        status: "CHANGES_REQUESTED",
        changesRequestedReason: "Add the mobile layout",
      }),
    );

    expect(await screen.findByText("Your instructor asked for changes")).toBeInTheDocument();
    expect(screen.getByText("Add the mobile layout")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("https://")).toHaveValue("https://figma.com/file/draft");
    expect(screen.getByRole("button", { name: "Submit assignment" })).toBeEnabled();
  });

  it("shows the grade and feedback once graded", async () => {
    renderPage(
      {},
      submission({
        status: "GRADED",
        score: 88,
        submittedAt: "2026-10-02T09:00:00.000Z",
        missedAt: "2026-10-01T17:00:00.000Z",
        assignment: { id: "a1", title: "Grid study", submissionType: "LINK", maxScore: 100 },
        feedback: "Strong hierarchy",
        reviewer: { name: "Tolu Ade" },
      }),
    );

    expect(await screen.findByText("88")).toBeInTheDocument();
    expect(screen.getByText("/100")).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByText("Feedback from Tolu Ade")).toBeInTheDocument();
    expect(screen.getByText("Strong hierarchy")).toBeInTheDocument();
  });

  it("sends a file as a multipart upload", async () => {
    const bodies: unknown[] = [];
    mockApi({
      "GET /student/assignments/a1": envelope({ ...assignment, submissionType: "FILE_UPLOAD" }),
      "GET /student/assignments/a1/submission": envelope(null),
      "POST /student/assignments/a1/submission": (body: unknown) => {
        bodies.push(body);
        return envelope(submission({ submissionType: "FILE_UPLOAD" }));
      },
    });
    const { user, container } = renderWithClient(<StudentAssignmentPage />);

    await screen.findByText("Choose a file or drag & drop it here.");
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    await user.upload(input, new File(["%PDF"], "report.pdf", { type: "application/pdf" }));
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    const dialog = await screen.findByRole("dialog", { name: "Save as a draft?" });
    expect(within(dialog).getByText("report.pdf")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save draft" }));

    await vi.waitFor(() => expect(bodies).toHaveLength(1));
    const form = bodies[0] as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect(form.get("submissionType")).toBe("FILE_UPLOAD");
    expect((form.get("file") as File).name).toBe("report.pdf");
  });

  it("explains when the assignment can't be opened", async () => {
    mockApi({
      "GET /student/assignments/a1": reply(403, { success: false, message: "You are not enrolled on this track" }),
      "GET /student/assignments/a1/submission": envelope(null),
    });
    renderWithClient(<StudentAssignmentPage />);

    expect(await screen.findByText("This assignment isn't available")).toBeInTheDocument();
    expect(screen.getByText("You are not enrolled on this track")).toBeInTheDocument();
  });
});
