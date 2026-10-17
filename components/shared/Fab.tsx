"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Mobile floating action button, parked above the bottom nav (hidden at `lg`).
 * Shows icon + label at rest and shrinks to just the icon while the user is
 * scrolling down, Material "extended FAB" style. Spreads remaining props onto
 * the <button> so it works as an `asChild` dialog trigger.
 */
export function Fab({
  icon,
  label,
  className,
  ...props
}: { icon: ReactNode; label: string } & ComponentProps<"button">) {
  const [extended, setExtended] = useState(true);
  const lastY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY.current) < 8) return;
      setExtended(y < lastY.current || y < 24);
      lastY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "fixed right-4 z-30 lg:hidden",
        "bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+1rem)] md:bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+1.75rem)]",
        "neu-raised bg-primary text-primary-foreground flex h-14 items-center justify-center rounded-2xl",
        "transition-[width,box-shadow,transform] duration-200 active:scale-95 active:shadow-[var(--shadow-pressed-sm)]",
        "disabled:opacity-50",
        extended ? "gap-2 px-5" : "w-14",
        className,
      )}
      {...props}
    >
      <span className="[&_svg]:size-5">{icon}</span>
      {extended && <span className="text-sm font-semibold whitespace-nowrap">{label}</span>}
    </button>
  );
}
