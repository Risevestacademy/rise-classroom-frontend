"use client";

import dynamic from "next/dynamic";

/* Client only: the demo patches fetch before the first screen asks for data. */
export const ShowcaseDemoFrame = dynamic(() => import("@/components/landing/showcase/demo/ShowcaseDemo"), { ssr: false });
