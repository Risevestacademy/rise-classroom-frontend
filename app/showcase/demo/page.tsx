import type { Metadata } from "next";

import { ShowcaseDemoFrame } from "@/components/landing/showcase/demo/ShowcaseDemoFrame";

export const metadata: Metadata = {
  title: "Platform demo",
  robots: { index: false, follow: false },
};

/** The app inside the showcase tablet, loaded in its own frame. */
export default function ShowcaseDemoPage() {
  return <ShowcaseDemoFrame />;
}
