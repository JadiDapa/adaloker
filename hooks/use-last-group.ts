"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  lastGroupSnapshot,
  subscribeLastGroup,
  writeLastGroup,
  type LastGroup,
} from "@/lib/last-group";

export function useLastGroup(): LastGroup | null {
  const raw = useSyncExternalStore(subscribeLastGroup, lastGroupSnapshot, () => null);
  return useMemo(() => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as LastGroup;
    } catch {
      return null;
    }
  }, [raw]);
}

/** Records the currently open board as the "last group". */
export function useRememberLastGroup(group: LastGroup) {
  const { id, name } = group;
  useEffect(() => {
    writeLastGroup({ id, name });
  }, [id, name]);
}
