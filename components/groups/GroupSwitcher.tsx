"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, LayoutGrid } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { MOBILE_SHEET_CLASS } from "@/components/shared/ResponsiveDialog";
import { Monogram } from "@/components/shared/Monogram";
import { useRememberLastGroup } from "@/hooks/use-last-group";
import { cn } from "@/lib/utils";

type GroupSummary = { id: string; name: string; applicationCount: number };

/**
 * Mobile board title: the group name is a button that opens a sheet for
 * hopping straight to another group's board. Also records this board as the
 * "last group" for the bottom nav's Board tab.
 */
export function GroupSwitcher({
  current,
  groups,
}: {
  current: { id: string; name: string };
  groups: GroupSummary[];
}) {
  const [open, setOpen] = useState(false);
  useRememberLastGroup(current);

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <button
          type="button"
          className="-ml-1 flex min-h-11 max-w-full items-center gap-1 rounded-xl px-1 text-left active:opacity-60"
        >
          <h1 className="truncate text-[1.75rem] leading-tight font-bold tracking-tight">
            {current.name}
          </h1>
          <ChevronDown className="text-muted-foreground size-6 shrink-0" />
        </button>
      </DrawerTrigger>
      <DrawerContent className={cn(MOBILE_SHEET_CLASS, "data-[vaul-drawer-direction=bottom]:max-h-[80dvh]")}>
        <DrawerHeader className="px-5 pt-3 pb-2 text-left md:text-left">
          <DrawerTitle className="text-lg font-semibold">Switch board</DrawerTitle>
        </DrawerHeader>
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-2">
          {groups.map((group) => {
            const selected = group.id === current.id;
            return (
              <li key={group.id}>
                <Link
                  href={`/groups/${group.id}`}
                  onClick={() => setOpen(false)}
                  aria-current={selected ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-3 py-2.5",
                    selected ? "neu-pressed-sm" : "active:bg-muted/60",
                  )}
                >
                  <Monogram text={group.name} className="size-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{group.name}</span>
                    <span className="text-muted-foreground text-xs">
                      {group.applicationCount} loker
                    </span>
                  </span>
                  {selected && <Check className="text-primary size-5" />}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="px-5 pt-1 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <Link
            href="/groups"
            onClick={() => setOpen(false)}
            className="text-primary flex h-11 items-center justify-center gap-2 text-sm font-medium"
          >
            <LayoutGrid className="size-4" />
            All groups
          </Link>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
