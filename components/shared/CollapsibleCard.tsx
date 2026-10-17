"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * A Card whose body collapses behind its header on phones/tablets (accordion
 * style, so long forms become a scannable list of sections) but is always
 * expanded on desktop. Content stays mounted while collapsed, so form fields
 * inside keep their state.
 */
export function CollapsibleCard({
  title,
  description,
  meta,
  defaultOpen = false,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Small trailing text in the header, e.g. an item count. */
  meta?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <Card>
      <CardHeader>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((o) => !o)}
          className="-m-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-2xl p-2 text-left active:bg-muted/50 lg:pointer-events-none"
        >
          <span className="min-w-0 flex-1 space-y-1.5">
            <CardTitle className="flex items-center gap-2">
              {title}
              {meta !== undefined && (
                <span className="text-muted-foreground text-sm font-normal">{meta}</span>
              )}
            </CardTitle>
            {description && (
              <CardDescription className={cn(!open && "line-clamp-1 lg:line-clamp-none")}>
                {description}
              </CardDescription>
            )}
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "text-muted-foreground mt-0.5 size-5 shrink-0 transition-transform lg:hidden",
              open && "rotate-180",
            )}
          />
        </button>
      </CardHeader>
      <CardContent id={contentId} className={cn(!open && "hidden lg:block")}>
        {children}
      </CardContent>
    </Card>
  );
}
