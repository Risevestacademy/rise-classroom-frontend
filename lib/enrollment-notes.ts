import { queryOptions, type QueryClient } from "@tanstack/react-query";

import { api, ApiError, type Envelope, type Paginated } from "@/lib/api";
import type { Role } from "@/lib/auth";

/** Which staff API the signed-in user reads notes through. */
export type NotesScope = "admin" | "instructor" | "mentor";

type NoteActor = { id: string; name: string; firstName: string; lastName: string };

/**
 * A staff note on a student's enrollment. Admins, the instructors assigned to
 * the enrollment's cohort and track, and the student's mentor see them; the
 * student never does.
 */
export type EnrollmentNote = {
  id: string;
  enrollmentId: string;
  authorId: string;
  body: string;
  isPinned: boolean;
  pinnedAt: string | null;
  createdAt: string;
  updatedAt: string;
  author: NoteActor;
  pinnedBy: NoteActor | null;
};

/*
 * PENDING-BACKEND: notes have no title, only a body. The design asks for a
 * title, so it is saved as the body's first line, followed by a blank line.
 * A note written elsewhere without one shows with no title.
 */
const titleBreak = "\n\n";

export function composeNoteBody(title: string, text: string) {
  return `${title.trim()}${titleBreak}${text.trim()}`;
}

export function parseNoteBody(body: string) {
  const end = body.indexOf(titleBreak);
  const title = end > 0 ? body.slice(0, end) : "";
  if (!title || title.includes("\n")) return { title: null, text: body };
  return { title, text: body.slice(end + titleBreak.length) };
}

export async function listEnrollmentNotes(scope: NotesScope, enrollmentId: string) {
  const items: EnrollmentNote[] = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const { data } = await api.get<Envelope<Paginated<EnrollmentNote>>>(
      `/${scope}/enrollments/${enrollmentId}/notes`,
      { query: { page, limit: 100 } },
    );
    items.push(...data.items);
    totalPages = data.totalPages;
  }
  return items;
}

export const enrollmentNoteKeys = {
  all: () => ["enrollment-notes"] as const,
  list: (enrollmentId: string) => ["enrollment-notes", enrollmentId] as const,
};

export const enrollmentNoteQueries = {
  /** Pinned notes first, then the newest. */
  list: (scope: NotesScope, enrollmentId: string) =>
    queryOptions({
      queryKey: enrollmentNoteKeys.list(enrollmentId),
      queryFn: () => listEnrollmentNotes(scope, enrollmentId),
      enabled: enrollmentId.length > 0,
      staleTime: 30_000,
    }),
};

export async function createEnrollmentNote(
  scope: NotesScope,
  enrollmentId: string,
  body: string,
) {
  const { data } = await api.post<Envelope<EnrollmentNote>>(
    `/${scope}/enrollments/${enrollmentId}/notes`,
    { body },
  );
  return data;
}

export async function updateEnrollmentNote(scope: NotesScope, noteId: string, body: string) {
  const { data } = await api.patch<Envelope<EnrollmentNote>>(
    `/${scope}/student-enrollment-notes/${noteId}`,
    { body },
  );
  return data;
}

export async function setEnrollmentNotePinned(
  scope: NotesScope,
  noteId: string,
  pinned: boolean,
) {
  const { data } = await api.patch<Envelope<EnrollmentNote>>(
    `/${scope}/student-enrollment-notes/${noteId}/pin`,
    { pinned },
  );
  return data;
}

export function deleteEnrollmentNote(scope: NotesScope, noteId: string) {
  return api.delete(`/${scope}/student-enrollment-notes/${noteId}`);
}

export function refreshEnrollmentNotes(queryClient: QueryClient, enrollmentId: string) {
  return queryClient.invalidateQueries({ queryKey: enrollmentNoteKeys.list(enrollmentId) });
}

/** Only the author can edit; the author or a super admin can delete. */
export function notePermissions(
  note: EnrollmentNote,
  viewer: { id: string; role: Role } | undefined,
) {
  const isAuthor = Boolean(viewer) && viewer?.id === note.authorId;
  return {
    canEdit: isAuthor,
    canDelete: isAuthor || viewer?.role === "SUPERADMIN",
  };
}

const roleLabels: Partial<Record<Role, string>> = {
  SUPERADMIN: "Admin",
  INSTRUCTOR: "Instructor",
  MENTOR: "Mentor",
};

/**
 * PENDING-BACKEND: a note's author comes without a role, so it's only known
 * for the viewer and the people the page passes in, such as the mentor.
 */
export function noteAuthorRole(
  authorId: string,
  viewer: { id: string; role: Role } | undefined,
  knownRoles: Record<string, string> = {},
) {
  if (viewer && authorId === viewer.id) return roleLabels[viewer.role] ?? "Staff";
  return knownRoles[authorId] ?? "Staff";
}

export function formatNoteDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function noteErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  if (error.status === 403) return "You don't have access to this student's notes.";
  if (error.status === 404) return "This note no longer exists.";
  return error.message || "Something went wrong. Try again.";
}
