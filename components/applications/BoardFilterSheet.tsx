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
import { FIT_LABEL } from "@/lib/job-labels";
import { cn } from "@/lib/utils";
import { FitLevelValues } from "@/servers/validators/job-application.validator";
import {
  ALL,
  SORT_LABELS,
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

function ChipSection({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <section>
      <SectionLabel>{label}</SectionLabel>
      <div className="flex flex-wrap gap-2">
        {[{ value: ALL as string, label: "Any" }, ...options].map((o) => (
          <Chip key={o.value} selected={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </Chip>
        ))}
      </div>
    </section>
  );
}

/** Mobile bottom sheet with the filters that don't fit the chip row (fit,
 * category, source, deadline) and sort order. */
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
    "deadline",
    "foundAt",
    "postedAt",
    "statusUpdatedAt",
    "company",
    "position",
    "category",
    "fit",
    "status",
  ];
  const asOptions = (values: string[]) => values.map((v) => ({ value: v, label: v }));

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className={cn(MOBILE_SHEET_CLASS, "data-[vaul-drawer-direction=bottom]:max-h-[90dvh]")}>
        <DrawerHeader className="flex-row items-center justify-between px-5 pt-3 pb-2 text-left md:text-left">
          <DrawerTitle className="text-lg font-semibold">Filter &amp; sort</DrawerTitle>
          <Button
            variant="ghost"
            size="sm"
            className="text-primary"
            onClick={filters.resetSheet}
            disabled={filters.sheetFilterCount === 0}
          >
            Reset
          </Button>
        </DrawerHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pb-4">
          <section className="flex flex-wrap gap-2">
            <Chip
              selected={filters.deadlineSoon}
              onClick={() => filters.setDeadlineSoon(!filters.deadlineSoon)}
            >
              Deadline soon
            </Chip>
            <Chip
              selected={filters.appliedOnly}
              onClick={() => filters.setAppliedOnly(!filters.appliedOnly)}
            >
              Applied only
            </Chip>
          </section>

          <ChipSection
            label="Fit"
            value={filters.fitFilter}
            onChange={(v) => filters.setFitFilter(v as typeof filters.fitFilter)}
            options={FitLevelValues.map((v) => ({ value: v, label: FIT_LABEL[v] }))}
          />
          <ChipSection
            label="Source"
            value={filters.sourceFilter}
            onChange={filters.setSourceFilter}
            options={asOptions(filters.sources)}
          />
          <ChipSection
            label="Category"
            value={filters.categoryFilter}
            onChange={filters.setCategoryFilter}
            options={asOptions(filters.categories)}
          />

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
