import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** Stable 0–359 hue from a string, so the same company/group always gets the same color. */
function hueOf(text: string) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(hash) % 360;
}

const STRIP_PREFIX = /^(pt|cv|tbk|ud|pd)\.?\s+/i;

function initialsOf(text: string) {
  const words = text.replace(STRIP_PREFIX, "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** App-icon-like initials tile (e.g. "PT Surya Sarana" → "SS"), tinted per name. */
export function Monogram({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      style={{ "--mono-h": hueOf(text) } as CSSProperties}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-2xl text-sm font-semibold tracking-tight",
        "bg-[oklch(0.72_0.11_var(--mono-h)/0.2)] text-[oklch(0.5_0.13_var(--mono-h))]",
        "dark:bg-[oklch(0.72_0.11_var(--mono-h)/0.16)] dark:text-[oklch(0.8_0.1_var(--mono-h))]",
        className,
      )}
    >
      {initialsOf(text)}
    </span>
  );
}
