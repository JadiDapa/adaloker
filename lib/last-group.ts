/** The last group board the user opened — powers the bottom nav's "Board" tab
 * and the "Continue" shortcut on /groups. Per-device convenience only, so it
 * lives in localStorage and every access tolerates storage being unavailable. */
const KEY = "adaloker:lastGroup";

export type LastGroup = { id: string; name: string };

export function readLastGroup(): LastGroup | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as LastGroup) : null;
  } catch {
    return null;
  }
}

export function writeLastGroup(group: LastGroup) {
  try {
    localStorage.setItem(KEY, JSON.stringify(group));
    window.dispatchEvent(new Event(KEY));
  } catch {
    // Private mode / blocked storage — the shortcut just won't appear.
  }
}

export function forgetLastGroup() {
  try {
    localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(KEY));
  } catch {}
}

/** Subscribe helper for useSyncExternalStore — fires on same-tab writes and on
 * other tabs' `storage` events. */
export function subscribeLastGroup(onChange: () => void) {
  window.addEventListener(KEY, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(KEY, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Raw string snapshot so useSyncExternalStore gets a stable value between reads. */
export function lastGroupSnapshot() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
