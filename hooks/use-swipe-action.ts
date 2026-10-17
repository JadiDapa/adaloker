"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

/** Horizontal movement (px) before a gesture is treated as a swipe rather than a tap/scroll. */
const LOCK_DISTANCE = 8;

/**
 * Swipe-to-reveal for a list row (iOS Mail style). Swiping left reveals
 * `revealWidth` px of trailing actions and snaps open past half of it;
 * swiping right past `rightThreshold` fires `onSwipeRight` (a leading quick
 * action). Vertical drags are left to the browser (`touch-action: pan-y`), and
 * the click that ends a swipe is swallowed so it doesn't also open the row.
 */
export function useSwipeAction({
  open,
  onOpenChange,
  revealWidth,
  rightThreshold = 96,
  onSwipeRight,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  revealWidth: number;
  rightThreshold?: number;
  onSwipeRight?: () => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef<{ x: number; y: number; axis: "x" | "y" | null; base: number } | null>(
    null,
  );
  const swallowClick = useRef(false);

  const base = open ? -revealWidth : 0;
  const offset = drag ?? base;

  const end = () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.axis !== "x" || drag === null) {
      setDrag(null);
      return;
    }
    if (onSwipeRight && drag > rightThreshold) {
      onSwipeRight();
      onOpenChange(false);
    } else {
      onOpenChange(drag < -revealWidth / 2);
    }
    setDrag(null);
  };

  const handlers = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      gesture.current = { x: e.clientX, y: e.clientY, axis: null, base };
      swallowClick.current = false;
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const g = gesture.current;
      if (!g) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (g.axis === null) {
        if (Math.abs(dx) > LOCK_DISTANCE && Math.abs(dx) > Math.abs(dy)) {
          g.axis = "x";
          e.currentTarget.setPointerCapture(e.pointerId);
        } else if (Math.abs(dy) > LOCK_DISTANCE) {
          g.axis = "y";
        }
      }
      if (g.axis !== "x") return;
      swallowClick.current = true;
      const raw = g.base + dx;
      const maxRight = onSwipeRight ? rightThreshold * 1.4 : 0;
      // Rubber-band past the fully revealed position.
      const min = -revealWidth;
      const clamped = raw < min ? min + (raw - min) * 0.25 : Math.min(raw, maxRight);
      setDrag(clamped);
    },
    onPointerUp: end,
    onPointerCancel: end,
    onClickCapture: (e: React.MouseEvent) => {
      if (swallowClick.current) {
        e.preventDefault();
        e.stopPropagation();
        swallowClick.current = false;
      }
    },
  };

  return { offset, isDragging: drag !== null, handlers };
}
