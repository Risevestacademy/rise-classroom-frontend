import type { Metadata } from "next";

import { MenteeProfile } from "./MenteeProfile";

export const metadata: Metadata = { title: "Student profile" };

export default async function MentorStudentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MenteeProfile userId={id} />;
}
