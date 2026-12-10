"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

/** Bump the suffix whenever column ids change, so stale preferences are ignored. */
const KEY = "adaloker:hiddenColumns:v2";

function subscribe(onChange: () => void) {
  window.addEventListener(KEY, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(KEY, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function snapshot() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Which table columns are hidden — per-device, so it lives in localStorage. */
export function useHiddenColumns(defaultHidden: string[]) {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const hidden = useMemo(() => {
    try {
      const stored: unknown = raw ? JSON.parse(raw) : null;
      return new Set<string>(Array.isArray(stored) ? (stored as string[]) : defaultHidden);
    } catch {
      return new Set<string>(defaultHidden);
    }
  }, [raw, defaultHidden]);

  const toggle = useCallback(
    (id: string) => {
      const next = new Set(hidden);
      if (!next.delete(id)) next.add(id);
      try {
        localStorage.setItem(KEY, JSON.stringify([...next]));
        window.dispatchEvent(new Event(KEY));
      } catch {
        // Private mode / blocked storage — the choice just isn't remembered.
      }
    },
    [hidden],
  );

  return { hidden, toggle };
}
