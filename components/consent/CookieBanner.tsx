"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { getConsent, onConsentChange, setConsent } from "@/lib/analytics/consent";

// "unknown" on the server so the banner never flashes for visitors who already chose.
// Inside a frame (the showcase tablet) the page around it asks instead.
const useConsent = () =>
  useSyncExternalStore(
    onConsentChange,
    () => (window.self === window.top ? getConsent() : "unknown"),
    () => "unknown" as const,
  );

// LiveKit's recorder films this page, so nothing should cover it.
const hiddenOn = ["/recorder"];

export function CookieBanner() {
  const pathname = usePathname();
  const consent = useConsent();
  if (consent !== null || hiddenOn.some((path) => pathname.startsWith(path))) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie preferences"
      className="fixed inset-x-4 bottom-4 z-[100] flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 text-text-primary shadow-[0_12px_40px_rgba(7,12,57,0.16)] sm:left-6 sm:right-auto sm:bottom-6 sm:max-w-[380px]"
    >
      <div className="flex flex-col gap-1.5">
        <p className="text-[15px] leading-5 font-semibold">We use cookies</p>
        <p className="text-[13px] leading-5 text-text-secondary">
          Essential cookies keep Rise Classroom running smoothly. With your consent, we also use analytics cookies to understand how you use the platform and improve your experience.{" "}
          <Link href="/privacy-policy#cookies-and-analytics" className="font-medium text-text-brand underline underline-offset-2">
            Learn more
          </Link>
        </p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setConsent("declined")}
          className="h-10 flex-1 cursor-pointer rounded-full border border-neutral-300 bg-white px-4 text-[14px] font-medium transition-colors hover:bg-neutral-100"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => setConsent("accepted")}
          className="h-10 flex-1 cursor-pointer rounded-full bg-brand-950 px-4 text-[14px] font-medium text-white transition-colors hover:bg-brand-800"
        >
          Accept
        </button>
      </div>
    </div>
  );
}
