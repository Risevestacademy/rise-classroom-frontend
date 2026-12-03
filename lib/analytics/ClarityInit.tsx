'use client';

import { useEffect } from 'react';
import Clarity from '@microsoft/clarity';
import { getConsent, onConsentChange } from '@/lib/analytics/consent';

export function ClarityInit() {
  // Starts only once the visitor has accepted cookies, and then on their first
  // interaction rather than during page load, so it stays out of the first paint.
  useEffect(() => {
    const projectId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;
    if (!projectId) return;

    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    let started = false;
    const start = () => {
      stop();
      if (started) return;
      started = true;
      Clarity.init(projectId);
    };
    const stop = () =>
      events.forEach((event) => window.removeEventListener(event, start));
    const arm = () => {
      if (started || getConsent() !== "accepted") return;
      events.forEach((event) =>
        window.addEventListener(event, start, { once: true, passive: true }),
      );
    };

    arm();
    const unsubscribe = onConsentChange(arm);
    return () => {
      stop();
      unsubscribe();
    };
  }, []);

  return null;
}
