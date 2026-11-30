"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { adminQueries } from "@/lib/admin";
import { instructorQueries } from "@/lib/instructor";

/**
 * Whose calendar and live sessions these are. Admins pick from every cohort,
 * track and person; instructors from the tracks they're assigned to and
 * their students; mentors schedule mentorship sessions with their own
 * mentees, since the admin lists are closed to them. Students can only view.
 */
export type CalendarArea = "admin" | "instructor" | "mentor" | "student";

const AreaContext = React.createContext<CalendarArea>("admin");

export function CalendarAreaProvider({
  area,
  children,
}: {
  area: CalendarArea;
  children: React.ReactNode;
}) {
  return <AreaContext value={area}>{children}</AreaContext>;
}

export const useCalendarArea = () => React.useContext(AreaContext);

export type CalendarTracks = {
  /* Whether events can be for tracks at all. Mentors and students can't. */
  byTrack: boolean;
  /* Whether "All tracks" may be offered: the API keeps `allTracks` for superadmins. */
  allowAll: boolean;
  isPending: boolean;
  tracks: { id: string; name: string }[];
};

/*
 * The tracks this area may invite to an event or filter by. Admins get every
 * active track; instructors only the ones they're assigned to, narrowed to
 * `cohortId` when given, since the API refuses any other.
 */
export function useCalendarTracks({
  cohortId,
  enabled = true,
}: { cohortId?: string; enabled?: boolean } = {}): CalendarTracks {
  const area = useCalendarArea();
  const all = useQuery({
    ...adminQueries.tracks("ACTIVE"),
    enabled: enabled && area === "admin",
  });
  const assigned = useQuery({
    ...instructorQueries.myTracks(),
    enabled: enabled && area === "instructor",
  });

  if (area === "admin") {
    return {
      byTrack: true,
      allowAll: true,
      isPending: all.isPending,
      tracks: (all.data ?? []).map(({ id, name }) => ({ id, name })),
    };
  }
  if (area === "instructor") {
    const tracks = new Map<string, { id: string; name: string }>();
    for (const assignment of assigned.data ?? []) {
      if (cohortId && assignment.cohortId !== cohortId) continue;
      tracks.set(assignment.trackId, {
        id: assignment.trackId,
        name: assignment.track?.name ?? assignment.trackId,
      });
    }
    return {
      byTrack: true,
      allowAll: false,
      isPending: assigned.isPending,
      tracks: [...tracks.values()],
    };
  }
  return { byTrack: false, allowAll: false, isPending: false, tracks: [] };
}
