"use client";

import { format } from "date-fns";
import { CalendarDays, Check } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { MOBILE_SHEET_CLASS } from "@/components/shared/ResponsiveDialog";
import { ApplicationStatusValues } from "@/servers/validators/job-application.validator";
import { cn } from "@/lib/utils";
import { STATUS_COLOR_VAR, STATUS_DESCRIPTION, statusLabel } from "./StatusBadge";
import { useBoard } from "./board-context";
import { getMyAppliedAt, getMyStatus } from "./use-application-filters";
import type { Application } from "./types";

/** iOS-style action sheet for picking your own status (+ its date) on mobile —
 * replaces the desktop table's Select + date Popover. */
export function StatusActionSheet({
  application,
  open,
  onOpenChange,
}: {
  application: Application | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { viewer, actions } = useBoard();
  const myStatus = application ? getMyStatus(application, viewer.id) : "WISHLIST";
  const myAppliedAt = application ? getMyAppliedAt(application, viewer.id) : null;

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className={cn(MOBILE_SHEET_CLASS, "data-[vaul-drawer-direction=bottom]:max-h-[90dvh]")}>
        <DrawerHeader className="px-5 pt-3 pb-1 text-left md:text-left">
          <DrawerTitle className="text-lg font-semibold">Your status</DrawerTitle>
          <DrawerDescription className="truncate">
            {application ? `${application.company} · ${application.position}` : ""}
          </DrawerDescription>
        </DrawerHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <ul role="listbox" aria-label="Status" className="space-y-0.5">
            {ApplicationStatusValues.map((status) => {
              const selected = status === myStatus;
              return (
                <li key={status}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      if (application && !selected) actions.setStatus(application, status);
                      onOpenChange(false);
                    }}
                    className={cn(
                      "neu-transition flex min-h-13 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left",
                      selected ? "neu-pressed-sm" : "active:bg-muted/60",
                    )}
                  >
                    <span
                      aria-hidden
                      className="size-3 shrink-0 rounded-full"
                      style={{ backgroundColor: STATUS_COLOR_VAR[status] }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{statusLabel(status)}</span>
                      <span className="text-muted-foreground block truncate text-xs">
                        {STATUS_DESCRIPTION[status]}
                      </span>
                    </span>
                    {selected && <Check className="text-primary size-5 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>

          {application && (
            <label className="neu-raised-sm mx-1 mt-4 flex min-h-13 items-center gap-3 rounded-2xl px-4 py-2">
              <CalendarDays className="text-muted-foreground size-5 shrink-0" />
              <span className="flex-1 text-sm font-medium">{statusLabel(myStatus)} date</span>
              <input
                key={`${application.id}-${myAppliedAt?.toString() ?? ""}`}
                type="date"
                defaultValue={myAppliedAt ? format(myAppliedAt, "yyyy-MM-dd") : ""}
                onChange={(e) => actions.setAppliedAt(application, e.target.value)}
                className="text-primary bg-transparent text-right text-base outline-none"
              />
            </label>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
