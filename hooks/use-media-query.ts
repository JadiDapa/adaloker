"use client";

import { useSyncExternalStore } from "react";

/** Matches Tailwind's `lg` breakpoint — below it the app uses the mobile shell
 * (top bar + bottom nav, compact lists, bottom-sheet drawers). */
export const MOBILE_QUERY = "(max-width: 1023.98px)";

/** Subscribes to a CSS media query. Server render (and the first client render)
 * returns `false`, so layout-critical mobile/desktop splits should still be done
 * with CSS (`lg:hidden` / `hidden lg:block`) — use this only to pick between
 * primitives (e.g. Drawer vs Dialog) that are mounted on interaction anyway. */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function useIsMobile() {
  return useMediaQuery(MOBILE_QUERY);
}
