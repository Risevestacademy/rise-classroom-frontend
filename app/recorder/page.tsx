import type { Metadata } from "next";

import { RecorderView } from "@/components/live-room/RecorderView";

type Props = {
  searchParams: Promise<{ url?: string; token?: string }>;
};

export const metadata: Metadata = {
  title: "Session recording",
  robots: { index: false, follow: false },
};

/**
 * Opened by LiveKit's recorder, not by people: the backend points the
 * session recording at this page (`customBaseUrl`), and LiveKit adds the
 * room's address and a recorder token. It's outside the signed-in areas
 * because the recorder has no account; the token is what lets it in.
 */
export default async function RecorderPage({ searchParams }: Props) {
  const { url, token } = await searchParams;
  return <RecorderView serverUrl={url} token={token} />;
}
