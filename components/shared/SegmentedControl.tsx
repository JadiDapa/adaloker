"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** iOS-style segmented control — a sunken track with the selected segment raised. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
  size = "default",
  "aria-label": ariaLabel,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode; icon?: ReactNode }[];
  className?: string;
  size?: "sm" | "default";
  "aria-label"?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("neu-pressed-sm flex w-full gap-1 rounded-full p-1", className)}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "neu-transition flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 font-medium whitespace-nowrap [&_svg]:size-4",
              size === "sm" ? "h-8 text-xs" : "h-10 text-sm",
              selected
                ? "neu-raised-sm text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
