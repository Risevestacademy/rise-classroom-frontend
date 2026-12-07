import type { Metadata } from "next";

import { lato2 } from "@/app/fonts";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Rise Classroom to continue learning, teaching or managing your cohorts.",
  alternates: { canonical: "/sign-in" },
  robots: { index: false, follow: false },
};

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  // Lato 2.0 for the design's Medium and SemiBold weights.
  return <div className={`contents font-landing ${lato2.variable}`}>{children}</div>;
}
