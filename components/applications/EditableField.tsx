"use client";

import { useState, type ChangeEvent, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

const VARIANT_CLASSES = {
  inline:
    "truncate rounded-sm bg-transparent px-1 py-0.5 neu-transition hover:bg-muted/50 focus:bg-background focus-visible:neu-focus-ring",
  // 16px text (and a taller touch target) below lg so iOS doesn't zoom on focus.
  field:
    "neu-pressed-sm neu-transition h-10 rounded-md bg-background px-2 text-base focus-visible:neu-focus-ring lg:h-8 lg:text-sm",
} as const;

type Variant = keyof typeof VARIANT_CLASSES;

/** Mirrors props across renders without an effect, per React's "adjusting
 * state when a prop changes" pattern — avoids the cascading-render lint
 * flag that `useEffect(() => setDraft(value), [value])` would trigger. */
function useSyncedDraft(value: string) {
  const [draft, setDraft] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setDraft(value);
  }
  return [draft, setDraft] as const;
}

/**
 * Click-to-edit text input — looks like plain text/a normal field until
 * focused, and only fires `onSave` on blur (not per keystroke), so callers
 * never need to debounce or poll. No border, ever — matches this app's
 * borderless, shadow-based (neumorphic) input styling.
 */
export function EditableField({
  value,
  onSave,
  placeholder,
  required,
  variant = "inline",
  className,
  list,
  multiline,
}: {
  value: string;
  onSave: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  variant?: Variant;
  className?: string;
  /** Id of a <datalist> to attach for autocomplete suggestions — free text still works. */
  list?: string;
  /** Wraps onto a second line (clipped after that) instead of truncating. */
  multiline?: boolean;
}) {
  const [draft, setDraft] = useSyncedDraft(value);

  const commit = () => {
    const trimmed = draft.trim();
    if (required && !trimmed) {
      setDraft(value);
      return;
    }
    if (trimmed !== value) onSave(trimmed);
    else if (trimmed !== draft) setDraft(trimmed);
  };

  const props = {
    value: draft,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft(e.target.value.replace(/\n/g, " ")),
    onBlur: commit,
    onKeyDown: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.currentTarget.blur();
      }
      if (e.key === "Escape") {
        setDraft(value);
        e.currentTarget.blur();
      }
    },
    placeholder,
    title: value || undefined,
    className: cn(
      "w-full min-w-0 border-none outline-none",
      VARIANT_CLASSES[variant],
      multiline &&
        "block max-h-10 resize-none overflow-hidden py-0 leading-5 whitespace-pre-wrap text-clip focus:overflow-y-auto",
      className,
    ),
  };

  return multiline ? <textarea rows={2} {...props} /> : <input list={list} {...props} />;
}
