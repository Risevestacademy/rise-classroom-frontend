"use client";

import * as React from "react";
import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { PersonAvatar } from "@/components/PersonAvatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LockedField } from "@/components/ui/locked-field";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { adminQueries, staffAssignments, type AdminUser } from "@/lib/admin";
import { adminDashboardKeys } from "@/lib/admin-dashboard";
import {
  assignMentor,
  getAssignMentorErrorMessage,
  maxMentees,
  mentorQueries,
} from "@/lib/mentors";
import { useDebounced } from "@/lib/use-debounced";

type Person = { id: string; name: string; email: string; image?: string | null };

const titleClass = "text-lg/6 font-semibold text-text-primary";
const descriptionClass = "font-work text-sm text-text-secondary";

function PersonCard({ person }: { person: Person }) {
  return (
    <div className="flex w-full items-center gap-3 rounded-xl bg-surface-subtle p-3">
      <PersonAvatar
        name={person.name}
        src={person.image}
        colorKey={person.id}
        size={40}
      />
      <div className="min-w-0">
        <p className="truncate text-base font-medium text-text-primary">
          {person.name}
        </p>
        <p className="truncate font-work text-sm text-text-secondary">
          {person.email}
        </p>
      </div>
    </div>
  );
}

export function AssignStudentsDialog({
  mentor,
  open,
  onOpenChange,
}: {
  mentor: AdminUser;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[620px]">
        {open && <AssignStudentsForm mentor={mentor} onOpenChange={onOpenChange} />}
      </DialogContent>
    </Dialog>
  );
}

function AssignStudentsForm({
  mentor,
  onOpenChange,
}: {
  mentor: AdminUser;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const debouncedSearch = useDebounced(search.trim());

  // Mentors can only take students from a cohort and track they're on.
  const scopes = staffAssignments(mentor).flatMap((assignment) =>
    assignment.cohort?.id && assignment.track?.id
      ? [{ cohortId: assignment.cohort.id, trackId: assignment.track.id }]
      : [],
  );
  // The API searches, so students past the first page can still be found.
  const lists = useQueries({
    queries: scopes.map((scope) => ({
      ...adminQueries.users({
        role: "STUDENT",
        ...scope,
        search: debouncedSearch || undefined,
        limit: 100,
      }),
      placeholderData: keepPreviousData,
    })),
  });
  // Current mentees are left out, and they count towards the mentor's limit.
  const mentees = useQuery(mentorQueries.mentees(mentor.id));
  const menteeIds = new Set(
    (mentees.data ?? []).map((mentee) => mentee.user.id),
  );
  const openPlaces = Math.max(0, maxMentees - menteeIds.size);

  // Students another mentor already has are left out too, since assigning
  // them would quietly move them here. PENDING-BACKEND: the users list doesn't
  // say who a student's mentor is, so they're found through the other mentors
  // on the same cohort and track. Use the list's mentor once the API sends it.
  const scopeKeys = new Set(
    scopes.map((scope) => `${scope.cohortId}:${scope.trackId}`),
  );
  const mentors = useQuery({
    ...mentorQueries.list(),
    enabled: scopes.length > 0,
  });
  const otherMentorIds = (mentors.data ?? [])
    .filter(
      (other) =>
        other.id !== mentor.id &&
        staffAssignments(other.user).some((assignment) =>
          scopeKeys.has(`${assignment.cohort?.id}:${assignment.track?.id}`),
        ),
    )
    .map((other) => other.id);
  const otherMentees = useQueries({
    queries: otherMentorIds.map((id) => mentorQueries.mentees(id)),
  });
  const takenIds = new Set(
    otherMentees.flatMap((list) => list.data ?? []).map((m) => m.user.id),
  );

  const isPending =
    mentees.isPending ||
    mentors.isPending ||
    lists.some((list) => list.isPending) ||
    otherMentees.some((list) => list.isPending);
  const isError =
    mentees.isError ||
    mentors.isError ||
    lists.some((list) => list.isError) ||
    otherMentees.some((list) => list.isError);
  const rows = [
    ...new Map(
      lists
        .flatMap((list) => list.data?.items ?? [])
        .filter((user) => !menteeIds.has(user.id) && !takenIds.has(user.id))
        .map((user) => [user.id, user]),
    ).values(),
  ];

  const assign = useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.allSettled(
        ids.map((studentUserId) =>
          assignMentor({ mentorId: mentor.id, studentUserId }),
        ),
      );
      const assigned = ids.filter((_, i) => results[i].status === "fulfilled");
      const failure = results.find((result) => result.status === "rejected");
      return { assigned, error: failure?.reason as unknown };
    },
    onSuccess: ({ assigned, error }) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      queryClient.invalidateQueries({
        queryKey: adminDashboardKeys.allControlTowers(),
      });
      if (!error) {
        onOpenChange(false);
        return;
      }
      setSelected((current) => {
        const next = new Set(current);
        assigned.forEach((id) => next.delete(id));
        return next;
      });
    },
  });

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  const outcome = assign.data;

  return (
    <div className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle className={titleClass}>Assign student</DialogTitle>
        <DialogDescription className={descriptionClass}>
          Select students to add to this mentor
        </DialogDescription>
      </DialogHeader>

      <PersonCard
        person={{
          id: mentor.id,
          name: mentor.name,
          email: mentor.email,
          image: mentor.image,
        }}
      />

      <div className="flex flex-col gap-6">
        <SearchField
          value={search}
          onValueChange={setSearch}
          placeholder="Search students by name or email"
          className="h-10"
        />
        <p className="text-sm font-medium text-black">
          {selected.size} {selected.size === 1 ? "student" : "students"} selected
          {mentees.data && (
            <span className="font-normal text-text-secondary">
              {" "}
              · {openPlaces} of {maxMentees} places left
            </span>
          )}
        </p>
      </div>

      <ul className="-my-3 flex max-h-80 flex-col gap-3 overflow-y-auto">
        {scopes.length === 0 ? (
          <EmptyRow>
            This mentor isn&apos;t on a cohort and track yet, so there&apos;s no
            one to assign.
          </EmptyRow>
        ) : isPending ? (
          Array.from({ length: 4 }).map((_, index) => (
            <li key={index} className="py-3">
              <Skeleton className="h-11 w-full" />
            </li>
          ))
        ) : isError ? (
          <EmptyRow>We couldn&apos;t load students. Please try again.</EmptyRow>
        ) : openPlaces === 0 ? (
          <EmptyRow>
            This mentor already has {maxMentees} students, the most a mentor
            can have.
          </EmptyRow>
        ) : rows.length === 0 ? (
          <EmptyRow>
            {debouncedSearch
              ? "No students match your search."
              : "There are no other students in this mentor's cohort and track."}
          </EmptyRow>
        ) : (
          rows.map((student) => {
            const name = student.name;
            return (
              <li key={student.id}>
                <label className="flex cursor-pointer items-center gap-2">
                  <Checkbox
                    checked={selected.has(student.id)}
                    disabled={
                      !selected.has(student.id) && selected.size >= openPlaces
                    }
                    onCheckedChange={(checked) => toggle(student.id, checked)}
                    className="size-4 border-icon-secondary"
                  />
                  <span className="flex min-w-0 items-center gap-3 p-3">
                    <PersonAvatar
                      name={name}
                      src={student.image}
                      colorKey={student.id}
                      size={40}
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-work text-sm font-medium tracking-[-0.01em] text-text-primary">
                        {name}
                      </span>
                      <span className="truncate font-work text-sm text-text-secondary">
                        {student.email}
                      </span>
                    </span>
                  </span>
                </label>
              </li>
            );
          })
        )}
      </ul>

      {outcome?.error !== undefined && (
        <p role="alert" className="font-work text-sm text-text-error">
          {outcome.assigned.length > 0 &&
            `Assigned ${outcome.assigned.length}, but not the rest. `}
          {getAssignMentorErrorMessage(outcome.error)}
        </p>
      )}

      <DialogFooter className="mt-0 gap-4 sm:justify-end">
        <Button variant="secondary" size="lg" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="lg"
          disabled={selected.size === 0 || assign.isPending}
          onClick={() => assign.mutate([...selected])}
        >
          {assign.isPending
            ? "Assigning…"
            : selected.size > 1
              ? "Assign students"
              : "Assign student"}
        </Button>
      </DialogFooter>
    </div>
  );
}

function EmptyRow({ children }: { children: React.ReactNode }) {
  return (
    <li className="py-6 text-center font-work text-sm text-text-muted">
      {children}
    </li>
  );
}

/** Confirms ending a student's mentorship with this mentor. */
export function UnassignStudentDialog({
  student,
  mentorName,
  open,
  onOpenChange,
  onUnassign,
}: {
  student: Person;
  mentorName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUnassign: () => Promise<unknown>;
}) {
  const unassign = useMutation({
    mutationFn: onUnassign,
    onSuccess: () => onOpenChange(false),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[583px]">
        <div className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle className={titleClass}>Unassign student</DialogTitle>
            <DialogDescription className={descriptionClass}>
              {student.name} will be removed from {mentorName}&apos;s students
              and won&apos;t have a mentor until you assign one.
            </DialogDescription>
          </DialogHeader>

          <PersonCard person={student} />

          {unassign.isError && (
            <p role="alert" className="font-work text-sm text-text-error">
              {unassign.error.message}
            </p>
          )}

          <DialogFooter className="mt-0 gap-4 sm:justify-end">
            <Button variant="secondary" size="lg" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="lg"
              disabled={unassign.isPending}
              onClick={() => unassign.mutate()}
            >
              {unassign.isPending ? "Unassigning…" : "Unassign student"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ReassignStudentDialog({
  student,
  currentMentor,
  open,
  onOpenChange,
  onReassign,
}: {
  student: Person;
  currentMentor: { id: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReassign: (mentorId: string) => Promise<unknown>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[583px]">
        {open && (
          <ReassignStudentForm
            student={student}
            currentMentor={currentMentor}
            onOpenChange={onOpenChange}
            onReassign={onReassign}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReassignStudentForm({
  student,
  currentMentor,
  onOpenChange,
  onReassign,
}: {
  student: Person;
  currentMentor: { id: string; name: string };
  onOpenChange: (open: boolean) => void;
  onReassign: (mentorId: string) => Promise<unknown>;
}) {
  const mentors = useQuery(mentorQueries.list());
  const profile = useQuery(adminQueries.user(student.id));
  const [mentorId, setMentorId] = React.useState("");

  // Only mentors on one of the student's cohort and track pairs can take them.
  const scopeKeys = new Set(
    (profile.data?.studentProfile ?? []).flatMap((membership) =>
      (membership.enrollment ?? []).map(
        (enrollment) => `${membership.cohort?.id}:${enrollment.track?.id}`,
      ),
    ),
  );
  const options = (mentors.data ?? [])
    .filter(
      (mentor) =>
        mentor.id !== currentMentor.id &&
        staffAssignments(mentor.user).some((assignment) =>
          scopeKeys.has(`${assignment.cohort?.id}:${assignment.track?.id}`),
        ),
    )
    .map((mentor) => ({ value: mentor.id, label: mentor.name }));
  const isPending = mentors.isPending || profile.isPending;
  const isError = mentors.isError || profile.isError;
  const placeholder = isPending
    ? "Loading mentors…"
    : isError
      ? "Couldn’t load mentors"
      : options.length === 0
        ? "No other mentors on this student’s track"
        : "Select a mentor";

  const reassign = useMutation({
    mutationFn: (id: string) => onReassign(id),
    onSuccess: () => onOpenChange(false),
  });

  return (
    <div className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle className={titleClass}>Reassign student</DialogTitle>
        <DialogDescription className={descriptionClass}>
          Change the mentor assigned to this student. They will be moved to new
          mentor&apos;s list immediately.
        </DialogDescription>
      </DialogHeader>

      <PersonCard person={student} />

      <LockedField label="Current mentor" value={currentMentor.name} />

      <Select
        label="New mentor"
        required
        placeholder={placeholder}
        value={mentorId}
        onChange={setMentorId}
        options={options}
      />

      {reassign.isError && (
        <p role="alert" className="font-work text-sm text-text-error">
          {getAssignMentorErrorMessage(reassign.error)}
        </p>
      )}

      <DialogFooter className="mt-0 gap-4 sm:justify-end">
        <Button variant="secondary" size="lg" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="lg"
          disabled={!mentorId || reassign.isPending}
          onClick={() => reassign.mutate(mentorId)}
        >
          {reassign.isPending ? "Reassigning…" : "Reassign student"}
        </Button>
      </DialogFooter>
    </div>
  );
}
