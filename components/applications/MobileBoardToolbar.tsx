"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { STICKY_UNDER_TOP_BAR } from "@/components/shared/layout-classes";
import { ApplicationStatusValues } from "@/servers/validators/job-application.validator";
import { cn } from "@/lib/utils";
import { STATUS_COLOR_VAR, statusLabel } from "./StatusBadge";
import { STATUS_FILTER_ALL, type ApplicationFilters, type StatusFilter } from "./use-application-filters";

function StatusChip({
  selected,
  onClick,
  color,
  label,
  count,
}: {
  selected: boolean;
  onClick: () => void;
  color?: string;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "neu-transition flex h-10 shrink-0 snap-start items-center gap-1.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap",
        selected ? "neu-active" : "neu-raised-sm text-muted-foreground",
      )}
    >
      {color && (
        <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: color }} />
      )}
      {label}
      <span className={cn("tabular-nums", selected ? "opacity-80" : "opacity-60")}>{count}</span>
    </button>
  );
}

/** Mobile board controls, pinned under the top bar: search, filter button and a
 * horizontally scrolling row of status chips with live counts. */
export function MobileBoardToolbar({
  filters,
  onOpenFilters,
}: {
  filters: ApplicationFilters;
  onOpenFilters: () => void;
}) {
  const select = (value: StatusFilter) =>
    filters.setStatusFilter(filters.statusFilter === value ? STATUS_FILTER_ALL : value);

  // Statuses nobody on screen has are hidden, except the one currently selected.
  const statuses = ApplicationStatusValues.filter(
    (s) => filters.statusCounts[s] > 0 || filters.statusFilter === s,
  );

  return (
    <div className={cn(STICKY_UNDER_TOP_BAR, "space-y-3 pt-2 pb-3 lg:hidden")}>
      <div className="flex items-center gap-2">
        <div className="neu-pressed-sm flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-4">
          <Search className="text-muted-foreground size-4 shrink-0" />
          <input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            value={filters.search}
            onChange={(e) => filters.setSearch(e.target.value)}
            placeholder="Search loker or #number"
            aria-label="Search applications"
            className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-base outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => filters.setSearch("")}
              className="text-muted-foreground -mr-2 flex size-8 items-center justify-center rounded-full"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenFilters}
          aria-label={`Filter and sort${filters.sheetFilterCount ? `, ${filters.sheetFilterCount} active` : ""}`}
          className={cn(
            "neu-transition relative flex size-11 shrink-0 items-center justify-center rounded-full",
            filters.sheetFilterCount ? "neu-active" : "neu-raised-sm active:neu-pressed-sm",
          )}
        >
          <SlidersHorizontal className="size-5" />
          {filters.sheetFilterCount > 0 && (
            <span className="bg-primary text-primary-foreground absolute -top-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full text-[0.625rem] font-bold">
              {filters.sheetFilterCount}
            </span>
          )}
        </button>
      </div>

      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1 md:-mx-6 md:scroll-px-6 md:px-6">
        <StatusChip
          selected={filters.statusFilter === STATUS_FILTER_ALL}
          onClick={() => filters.setStatusFilter(STATUS_FILTER_ALL)}
          label="All"
          count={filters.baseCount}
        />
        {statuses.map((status) => (
          <StatusChip
            key={status}
            selected={filters.statusFilter === status}
            onClick={() => select(status)}
            color={STATUS_COLOR_VAR[status]}
            label={statusLabel(status)}
            count={filters.statusCounts[status]}
          />
        ))}
      </div>
    </div>
  );
}
