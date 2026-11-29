"use client";

import * as React from "react";

/* State the guided setups share: what's kept in browser storage, and whether
   one of the app's own dialogs is open. */

const storageEvent = "guide-storage";

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(storageEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(storageEvent, onChange);
  };
}

/* A value kept in local or session storage, shared by every component that reads it. */
export function useStored(kind: "local" | "session", key: string | null) {
  const read = () => {
    if (!key) return null;
    try {
      return (kind === "local" ? localStorage : sessionStorage).getItem(key);
    } catch {
      return null;
    }
  };
  const value = React.useSyncExternalStore(subscribeToStorage, read, () => null);
  const write = React.useCallback(
    (next: string | null) => {
      if (!key) return;
      try {
        const storage = kind === "local" ? localStorage : sessionStorage;
        if (next === null) storage.removeItem(key);
        else storage.setItem(key, next);
      } catch {
        /* Without storage the guide just offers itself again next visit. */
      }
      window.dispatchEvent(new Event(storageEvent));
    },
    [kind, key],
  );
  return [value, write] as const;
}

/* Whether one of the app's own dialogs is open. A guide steps aside for it,
   since the spotlight can't sit over a dialog. */
function subscribeToDialogs(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}

export function useDialogOpen() {
  return React.useSyncExternalStore(
    subscribeToDialogs,
    () => Boolean(document.querySelector('[role="dialog"]:not([data-tour-card])')),
    () => false,
  );
}
