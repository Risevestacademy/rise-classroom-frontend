"use client";

import { useQueries, useQuery } from "@tanstack/react-query";

import type { VideoItem } from "@/components/lessons/LessonVideo";
import {
  byRelevance,
  liveSessionQueries,
  type LiveSession,
} from "@/lib/live-sessions";
import { isUnlocked, type CurriculumTopic } from "@/lib/student-lessons";

/**
 * Track meetings can be linked to a module or one of its lessons. The
 * curriculum doesn't say which sessions point at it, so these are picked out of
 * the student's own sessions.
 */
const linkedOnly = (sessions: LiveSession[]) =>
  sessions.filter((session) => session.linkedContent);

function useLinkedSessions() {
  return useQuery({ ...liveSessionQueries.list(), select: linkedOnly });
}

/** Sessions about this module or one of its unlocked lessons, the most relevant first. */
export function useModuleSessions(topic: CurriculumTopic) {
  const linked = useLinkedSessions();
  const lessons = new Set(
    topic.lessons.filter(isUnlocked).map((lesson) => lesson.id),
  );
  const sessions = (linked.data ?? [])
    .filter(({ linkedContent: link }) =>
      link?.type === "TOPIC" ? link.id === topic.id : lessons.has(link!.id),
    )
    .sort(byRelevance);
  return { sessions, isPending: linked.isPending };
}

/**
 * A finished session's recording, once it's ready to play. The link expires
 * after an hour, so `refresh` asks for a new one.
 */
export function useSessionRecordings(sessions: LiveSession[]) {
  const finished = sessions.filter((session) => session.status === "completed");
  const recordings = useQueries({
    queries: finished.map((session) => liveSessionQueries.recording(session.id)),
  });
  const urls = useQueries({
    queries: finished.map((session, index) => ({
      ...liveSessionQueries.recordingUrl(session.id),
      enabled: recordings[index]?.data?.status === "READY",
    })),
  });

  return finished.flatMap((session, index): (VideoItem & { sessionId: string })[] => {
    const recording = recordings[index]?.data;
    const url = urls[index];
    if (recording?.status !== "READY" || !url?.data) return [];
    return [
      {
        id: recording.id,
        sessionId: session.id,
        lessonId: session.linkedContent?.id ?? "",
        title: session.title,
        url: url.data,
        durationSec: recording.durationSeconds,
        extra: true,
        refresh: () => void url.refetch(),
      },
    ];
  });
}

/** Recordings of the calls linked to this lesson, to play after its own videos. */
export function useLessonCallRecordings(lessonId: string) {
  const linked = useLinkedSessions();
  const sessions = (linked.data ?? [])
    .filter(
      ({ linkedContent: link }) => link?.type === "LESSON" && link.id === lessonId,
    )
    .sort(byRelevance);
  return useSessionRecordings(sessions);
}
