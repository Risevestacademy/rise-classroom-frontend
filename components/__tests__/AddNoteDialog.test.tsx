import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";

import { AddNoteDialog } from "@/components/student-profile/AddNoteDialog";
import { NotesTab } from "@/components/student-profile/NotesTab";
import { MessageButton } from "@/components/student-profile/shared";
import {
  composeNoteBody,
  parseNoteBody,
  type EnrollmentNote,
} from "@/lib/enrollment-notes";
import { envelope, mockApi, renderWithClient, reply } from "@/test/utils";

function makeNote(overrides: Partial<EnrollmentNote> = {}): EnrollmentNote {
  const author = { id: "u-mentor", name: "David Orobosa", firstName: "David", lastName: "Orobosa" };
  return {
    id: "n1",
    enrollmentId: "e1",
    authorId: author.id,
    body: "Needs API support\n\nRecommend a follow-up session.",
    isPinned: false,
    pinnedAt: null,
    createdAt: "2026-09-28T10:00:00.000Z",
    updatedAt: "2026-09-28T10:00:00.000Z",
    author,
    pinnedBy: null,
    ...overrides,
  };
}

const page = (items: EnrollmentNote[]) =>
  envelope({ items, page: 1, limit: 100, total: items.length, totalPages: 1 });

const session = (id: string, role: string) => ({
  "GET /auth/get-session": { user: { id, role }, session: {} },
});

describe("note titles", () => {
  it("keeps the title as the body's first line", () => {
    const body = composeNoteBody(" API concepts ", " Needs help.\nBook a session. ");
    expect(body).toBe("API concepts\n\nNeeds help.\nBook a session.");
    expect(parseNoteBody(body)).toEqual({
      title: "API concepts",
      text: "Needs help.\nBook a session.",
    });
  });

  it("shows a note written without a title as plain text", () => {
    expect(parseNoteBody("Just a note")).toEqual({ title: null, text: "Just a note" });
    expect(parseNoteBody("Line one\nline two\n\nmore")).toEqual({
      title: null,
      text: "Line one\nline two\n\nmore",
    });
  });
});

describe("AddNoteDialog", () => {
  it("needs a title and a note, and starts empty each time", async () => {
    mockApi({});
    const { user } = renderWithClient(<AddNoteDialog scope="admin" enrollmentId="e1" />);

    await user.click(screen.getByRole("button", { name: "Add Note" }));
    const submit = screen.getByRole("button", { name: "Add note" });
    expect(submit).toBeDisabled();

    await user.type(screen.getByRole("textbox", { name: /title/i }), "API");
    expect(submit).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: /note/i }), "Help");
    expect(submit).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add Note" }));
    expect(screen.getByRole("textbox", { name: /title/i })).toHaveValue("");
  });

  it("saves the note through the signed-in role's API", async () => {
    const api = mockApi({
      "POST /mentor/enrollments/e1/notes": envelope(makeNote()),
    });
    const { user, invalidate } = renderWithClient(
      <AddNoteDialog scope="mentor" enrollmentId="e1" />,
    );

    await user.click(screen.getByRole("button", { name: "Add Note" }));
    await user.type(screen.getByRole("textbox", { name: /title/i }), "API concepts");
    await user.type(screen.getByRole("textbox", { name: /note/i }), "Needs help");
    await user.click(screen.getByRole("button", { name: "Add note" }));

    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.bodies("POST /mentor/enrollments/e1/notes")).toEqual([
      { body: "API concepts\n\nNeeds help" },
    ]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["enrollment-notes", "e1"] });
  });

  it("explains a failed save and stays open", async () => {
    mockApi({ "POST /admin/enrollments/e1/notes": reply(403) });
    const { user } = renderWithClient(<AddNoteDialog scope="admin" enrollmentId="e1" />);

    await user.click(screen.getByRole("button", { name: "Add Note" }));
    await user.type(screen.getByRole("textbox", { name: /title/i }), "API");
    await user.type(screen.getByRole("textbox", { name: /note/i }), "Help");
    await user.click(screen.getByRole("button", { name: "Add note" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You don't have access to this student's notes.",
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("NotesTab", () => {
  it("shows each note's title, text, author and role", async () => {
    mockApi({
      ...session("u-admin", "SUPERADMIN"),
      "GET /admin/enrollments/e1/notes": page([
        makeNote({ isPinned: true }),
        makeNote({
          id: "n2",
          authorId: "u-admin",
          author: { id: "u-admin", name: "Ada Admin", firstName: "Ada", lastName: "Admin" },
          body: "Great progress\n\nStrong UI review.",
        }),
      ]),
    });
    renderWithClient(
      <NotesTab scope="admin" enrollmentId="e1" knownRoles={{ "u-mentor": "Mentor" }} />,
    );

    await screen.findByText("Ada Admin");
    const cards = screen.getAllByRole("listitem");
    expect(within(cards[0]).getByText("Pinned")).toBeInTheDocument();
    expect(within(cards[0]).getByText("Needs API support")).toBeInTheDocument();
    expect(within(cards[0]).getByText("Recommend a follow-up session.")).toBeInTheDocument();
    expect(within(cards[0]).getByText("Mentor")).toBeInTheDocument();
    expect(within(cards[0]).getByText("Sep 28, 2026")).toBeInTheDocument();
    expect(within(cards[1]).getByText("Ada Admin")).toBeInTheDocument();
    expect(within(cards[1]).getByText("Admin")).toBeInTheDocument();
  });

  it("says when there are no notes yet", async () => {
    mockApi({
      ...session("u-admin", "SUPERADMIN"),
      "GET /instructor/enrollments/e1/notes": page([]),
    });
    renderWithClient(<NotesTab scope="instructor" enrollmentId="e1" />);

    expect(await screen.findByText("No notes yet")).toBeInTheDocument();
  });

  it("lets anyone pin, but only the author edit", async () => {
    const api = mockApi({
      ...session("u-instructor", "INSTRUCTOR"),
      "GET /instructor/enrollments/e1/notes": page([
        makeNote(),
        makeNote({
          id: "n2",
          authorId: "u-instructor",
          author: { id: "u-instructor", name: "Ivy Ike", firstName: "Ivy", lastName: "Ike" },
          body: "My own note\n\nText.",
        }),
      ]),
      "PATCH /instructor/student-enrollment-notes/n1/pin": envelope(makeNote({ isPinned: true })),
    });
    const { user, invalidate } = renderWithClient(
      <NotesTab scope="instructor" enrollmentId="e1" />,
    );

    // Their own note offers Edit once the session has loaded.
    await user.click(await screen.findByRole("button", { name: "My own note options" }));
    await screen.findByRole("menuitem", { name: "Edit note" });
    await user.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Needs API support options" }));
    const pin = await screen.findByRole("menuitem", { name: "Pin note" });
    expect(screen.queryByRole("menuitem", { name: "Edit note" })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Delete note" })).not.toBeInTheDocument();
    await user.click(pin);

    await vi.waitFor(() =>
      expect(api.bodies("PATCH /instructor/student-enrollment-notes/n1/pin")).toEqual([
        { pinned: true },
      ]),
    );
    await vi.waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["enrollment-notes", "e1"] }),
    );
  });

  it("lets the author edit the note", async () => {
    const api = mockApi({
      ...session("u-mentor", "MENTOR"),
      "GET /mentor/enrollments/e1/notes": page([makeNote()]),
      "PATCH /mentor/student-enrollment-notes/n1": envelope(makeNote()),
    });
    const { user } = renderWithClient(<NotesTab scope="mentor" enrollmentId="e1" />);

    await user.click(await screen.findByRole("button", { name: "Needs API support options" }));
    await user.click(await screen.findByRole("menuitem", { name: "Edit note" }));

    const title = await screen.findByRole("textbox", { name: /title/i });
    expect(title).toHaveValue("Needs API support");
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();

    await user.type(title, " now");
    await user.click(save);

    await vi.waitFor(() =>
      expect(api.bodies("PATCH /mentor/student-enrollment-notes/n1")).toEqual([
        { body: "Needs API support now\n\nRecommend a follow-up session." },
      ]),
    );
  });

  it("asks before a super admin deletes someone else's note", async () => {
    const api = mockApi({
      ...session("u-admin", "SUPERADMIN"),
      "GET /admin/enrollments/e1/notes": page([makeNote()]),
      "DELETE /admin/student-enrollment-notes/n1": reply(204, null),
    });
    const { user } = renderWithClient(<NotesTab scope="admin" enrollmentId="e1" />);

    await user.click(await screen.findByRole("button", { name: "Needs API support options" }));
    const remove = await screen.findByRole("menuitem", { name: "Delete note" });
    expect(screen.queryByRole("menuitem", { name: "Edit note" })).not.toBeInTheDocument();
    expect(remove).toHaveClass("text-text-error");
    await user.click(remove);

    expect(await screen.findByText("Delete Needs API support?")).toBeInTheDocument();
    expect(api.bodies("DELETE /admin/student-enrollment-notes/n1")).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Yes, Delete!" }));

    await vi.waitFor(() =>
      expect(api.bodies("DELETE /admin/student-enrollment-notes/n1")).toHaveLength(1),
    );
  });
});

describe("MessageButton", () => {
  it("opens an email to the person", () => {
    renderWithClient(<MessageButton email="ada@example.com" />);
    expect(screen.getByRole("link", { name: "Message" })).toHaveAttribute(
      "href",
      "mailto:ada@example.com",
    );
  });
});
