"use client";

import { ArrowDownNarrowWide, ArrowUpNarrowWide, Check } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { MOBILE_SHEET_CLASS } from "@/components/shared/ResponsiveDialog";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { cn, firstName } from "@/lib/utils";
import {
  ADDED_BY_FILTER_ALL,
  SORT_LABELS,
  type AppliedFilter,
  type ApplicationFilters,
  type SortKey,
} from "./use-application-filters";

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-muted-foreground mb-2 px-1 text-xs font-semibold tracking-wide uppercase">
      {children}
    </p>
  );
}

function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "neu-transition h-10 rounded-full px-4 text-sm font-medium",
        selected ? "neu-active" : "neu-raised-sm text-muted-foreground",
      )}
    >
      {children}
    </button>
  );
}

/** Mobile bottom sheet with the filters that don't fit the chip row: who added
 * it, whether you applied, and sort order. */
export function BoardFilterSheet({
  filters,
  open,
  onOpenChange,
}: {
  filters: ApplicationFilters;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const sortOptions: (SortKey | null)[] = [
    null,
    "company",
    "position",
    "status",
    "salary",
    "appliedUsers",
    "sourcePlatform",
    "addedBy",
  ];

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className={cn(MOBILE_SHEET_CLASS, "data-[vaul-drawer-direction=bottom]:max-h-[90dvh]")}>
        <DrawerHeader className="flex-row items-center justify-between px-5 pt-3 pb-2 text-left md:text-left">
          <DrawerTitle className="text-lg font-semibold">Filter &amp; sort</DrawerTitle>
          <Button
            variant="ghost"
            size="sm"
            className="text-primary"
            onClick={() => {
              filters.setAddedByFilter(ADDED_BY_FILTER_ALL);
              filters.setAppliedFilter("ALL");
              filters.setSort(null);
            }}
            disabled={filters.sheetFilterCount === 0}
          >
            Reset
          </Button>
        </DrawerHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pb-4">
          <section>
            <SectionLabel>Applied by me</SectionLabel>
            <SegmentedControl<AppliedFilter>
              aria-label="Applied by me"
              value={filters.appliedFilter}
              onChange={filters.setAppliedFilter}
              options={[
                { value: "ALL", label: "Any" },
                { value: "APPLIED", label: "Applied" },
                { value: "NOT_APPLIED", label: "Not yet" },
              ]}
            />
          </section>

          <section>
            <SectionLabel>Added by</SectionLabel>
            <div className="flex flex-wrap gap-2">
              <Chip
                selected={filters.addedByFilter === ADDED_BY_FILTER_ALL}
                onClick={() => filters.setAddedByFilter(ADDED_BY_FILTER_ALL)}
              >
                Everyone
              </Chip>
              {filters.creators.map((c) => (
                <Chip
                  key={c.id}
                  selected={filters.addedByFilter === c.id}
                  onClick={() => filters.setAddedByFilter(c.id)}
                >
                  {firstName(c.name)}
                </Chip>
              ))}
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between">
              <SectionLabel>Sort by</SectionLabel>
              {filters.sortKey && (
                <SegmentedControl
                  aria-label="Sort direction"
                  size="sm"
                  className="mb-2 w-auto"
                  value={filters.sortDir}
                  onChange={(dir) => filters.setSort(filters.sortKey, dir)}
                  options={[
                    { value: "asc", label: "Asc", icon: <ArrowUpNarrowWide /> },
                    { value: "desc", label: "Desc", icon: <ArrowDownNarrowWide /> },
                  ]}
                />
              )}
            </div>
            <ul className="neu-raised-sm divide-border/70 divide-y overflow-hidden rounded-2xl">
              {sortOptions.map((key) => {
                const selected = filters.sortKey === key;
                return (
                  <li key={key ?? "newest"}>
                    <button
                      type="button"
                      onClick={() => filters.setSort(key, key ? filters.sortDir : "asc")}
                      className="flex min-h-12 w-full items-center justify-between px-4 text-left text-sm active:bg-muted/60"
                    >
                      {key ? SORT_LABELS[key] : "Newest first"}
                      {selected && <Check className="text-primary size-5" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <DrawerFooter className="border-border/60 border-t px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <Button size="lg" onClick={() => onOpenChange(false)}>
            Show {filters.visibleApplications.length} loker
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
