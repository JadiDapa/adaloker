"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** Scroll distance after which the large page title has scrolled away and the
 * compact title fades into the bar (iOS "large title" behaviour). */
const COLLAPSE_AT = 44;

/**
 * Mobile/tablet top app bar (hidden at `lg`). Sticky and translucent; shows a
 * back chevron when `backHref` is set and right-aligned icon `actions`. The
 * compact centered title only appears once the page's large title (rendered
 * by AppShell) has scrolled out of view.
 */
export function MobileTopBar({
  title,
  backHref,
  backLabel = "Back",
  actions,
}: {
  title: string;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const onScroll = () => setCollapsed(window.scrollY > COLLAPSE_AT);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "pt-safe sticky top-0 z-40 lg:hidden",
        "bg-background/85 supports-backdrop-filter:backdrop-blur-xl transition-shadow duration-200",
        collapsed && "shadow-[0_6px_16px_-10px_var(--neu-dark)]",
      )}
    >
      <div className="relative flex h-(--top-bar-h) items-center justify-between gap-2 px-2">
        <div className="flex min-w-11 items-center">
          {backHref && (
            <Link
              href={backHref}
              aria-label={backLabel}
              className="text-primary neu-transition flex h-11 items-center gap-0.5 rounded-full pr-3 pl-1 text-sm font-medium active:opacity-60"
            >
              <ChevronLeft className="size-6" />
              <span className="max-w-[7rem] truncate">{backLabel}</span>
            </Link>
          )}
        </div>

        <p
          aria-hidden={!collapsed}
          className={cn(
            "pointer-events-none absolute inset-x-28 truncate text-center text-base font-semibold transition-all duration-200",
            collapsed ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
          )}
        >
          {title}
        </p>

        <div className="flex min-w-11 items-center justify-end gap-1">{actions}</div>
      </div>
    </header>
  );
}
