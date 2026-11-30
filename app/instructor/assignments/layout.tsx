import type { Metadata } from "next";

import { CurriculumScopeProvider } from "@/features/curriculum/scope";

export const metadata: Metadata = { title: "Assignments" };

/* The grading dialog reads the instructor's curriculum API from this scope. */
export default function InstructorAssignmentsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <CurriculumScopeProvider role="instructor">{children}</CurriculumScopeProvider>;
}
