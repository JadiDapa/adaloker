"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptics } from "@/lib/haptics";

/** Pull distance (px, after resistance) that triggers a refresh. */
const TRIGGER = 72;
const MAX_PULL = 110;

/**
 * Pull-down-to-refresh for touch devices, re-running the page's server
 * components via `router.refresh()`. Body has `overscroll-behavior: none`, so
 * this replaces the browser's own gesture — and installed (standalone) PWAs
 * have no reload button at all.
 */
export function PullToRefresh({ children, className }: { children: ReactNode; className?: string }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [pull, setPull] = useState(0);
  const startY = useRef<number | null>(null);
  const pullRef = useRef(0);

  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      startY.current = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
    };
    const onMove = (e: TouchEvent) => {
      if (startY.current === null) return;
      const dy = e.touches[0].clientY - startY.current;
      if (dy <= 0 || window.scrollY > 0) {
        pullRef.current = 0;
        setPull(0);
        return;
      }
      const next = Math.min(MAX_PULL, dy * 0.45);
      if (pullRef.current < TRIGGER && next >= TRIGGER) haptics.tap();
      pullRef.current = next;
      setPull(next);
    };
    const onEnd = () => {
      if (startY.current === null) return;
      startY.current = null;
      if (pullRef.current >= TRIGGER) startRefresh(() => router.refresh());
      pullRef.current = 0;
      setPull(0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [router]);

  const visible = pull > 0 || isRefreshing;
  const height = isRefreshing ? 52 : pull;

  return (
    <div className={className}>
      <div
        aria-live="polite"
        className={cn(
          "flex items-end justify-center overflow-hidden",
          pull === 0 && "transition-[height] duration-300",
        )}
        style={{ height: visible ? height : 0 }}
      >
        <span
          className="neu-raised-sm mb-2 flex size-9 items-center justify-center rounded-full"
          style={{ opacity: Math.min(1, height / TRIGGER) }}
        >
          <RefreshCw
            className={cn("text-primary size-4", isRefreshing && "animate-spin")}
            style={isRefreshing ? undefined : { transform: `rotate(${pull * 3}deg)` }}
          />
          <span className="sr-only">{isRefreshing ? "Refreshing" : "Pull to refresh"}</span>
        </span>
      </div>
      {children}
    </div>
  );
}
