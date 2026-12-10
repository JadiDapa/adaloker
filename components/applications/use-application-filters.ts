"use client";

import { useMemo, useState } from "react";
import { ApplicationStatusValues } from "@/servers/validators/job-application.validator";
import type { ApplicationStatus, FitLevel } from "@/generated/prisma";
import { deadlineState } from "@/lib/dates";
import { isAppliedStatus } from "@/lib/job-labels";
import type { Application } from "./types";

/** "No filter" value for every dropdown filter. */
export const ALL = "ALL" as const;
export type StatusFilter = typeof ALL | ApplicationStatus;
export type FitFilter = typeof ALL | FitLevel;
export type SortDirection = "asc" | "desc";
export type SortKey =
  | "number"
  | "foundAt"
  | "postedAt"
  | "deadline"
  | "statusUpdatedAt"
  | "company"
  | "position"
  | "category"
  | "fit"
  | "status";

export const SORT_LABELS: Record<SortKey, string> = {
  number: "Number",
  foundAt: "Found date",
  postedAt: "Posted date",
  deadline: "Deadline",
  statusUpdatedAt: "Status updated",
  company: "Company",
  position: "Position",
  category: "Category",
  fit: "Fit",
  status: "Status",
};

const FIT_ORDER: Record<FitLevel, number> = { BEST: 0, PARTIAL: 1, WEAK: 2 };

/** null = empty value; sorted last in both directions. */
function getSortValue(app: Application, key: SortKey): string | number | null {
  switch (key) {
    case "number":
      return app.number;
    case "foundAt":
    case "postedAt":
    case "deadline":
    case "statusUpdatedAt": {
      const date = app[key];
      return date ? new Date(date).getTime() : null;
    }
    case "company":
    case "position":
      return app[key].toLowerCase();
    case "category":
      return app.category?.toLowerCase() ?? null;
    case "fit":
      return app.fit ? FIT_ORDER[app.fit] : null;
    case "status":
      return ApplicationStatusValues.indexOf(app.status);
  }
}

function distinct(values: (string | null)[]) {
  return [...new Set(values.filter((v): v is string => Boolean(v)))].sort((a, b) =>
    a.localeCompare(b),
  );
}

/** Search / filter / sort state for the board — shared by the desktop table and
 * the mobile list so both views always show the same rows. */
export function useApplicationFilters(applications: Application[]) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(ALL);
  const [fitFilter, setFitFilter] = useState<FitFilter>(ALL);
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL);
  const [sourceFilter, setSourceFilter] = useState<string>(ALL);
  const [deadlineSoon, setDeadlineSoon] = useState(false);
  /** Only set by the "Dilamar" stat tile: any status that implies you applied. */
  const [appliedOnly, setAppliedOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>("asc");

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const setSort = (key: SortKey | null, dir: SortDirection = "asc") => {
    setSortKey(key);
    setSortDir(dir);
  };

  const categories = useMemo(() => distinct(applications.map((a) => a.category)), [applications]);
  const sources = useMemo(
    () => distinct(applications.map((a) => a.sourcePlatform)),
    [applications],
  );

  /** Everything except the status filter — the status chips show counts over this
   * set, so each chip says how many rows you'd get by tapping it. */
  const baseFiltered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return applications.filter((app) => {
      const matchesSearch =
        !query ||
        [
          app.company,
          app.position,
          app.location,
          app.category,
          app.requirements,
          app.salary,
          app.sourcePlatform,
          app.externalId,
        ].some((field) => field?.toLowerCase().includes(query)) ||
        `#${app.number}` === query;

      return (
        matchesSearch &&
        (fitFilter === ALL || app.fit === fitFilter) &&
        (categoryFilter === ALL || app.category === categoryFilter) &&
        (sourceFilter === ALL || app.sourcePlatform === sourceFilter) &&
        (!deadlineSoon || (app.deadline !== null && deadlineState(app.deadline) === "soon")) &&
        (!appliedOnly || isAppliedStatus(app.status))
      );
    });
  }, [applications, search, fitFilter, categoryFilter, sourceFilter, deadlineSoon, appliedOnly]);

  const statusCounts = useMemo(() => {
    const counts = Object.fromEntries(ApplicationStatusValues.map((s) => [s, 0])) as Record<
      ApplicationStatus,
      number
    >;
    for (const app of baseFiltered) counts[app.status]++;
    return counts;
  }, [baseFiltered]);

  const visibleApplications = useMemo(() => {
    const filtered =
      statusFilter === ALL ? baseFiltered : baseFiltered.filter((a) => a.status === statusFilter);

    if (!sortKey) return filtered;

    return [...filtered].sort((a, b) => {
      const va = getSortValue(a, sortKey);
      const vb = getSortValue(b, sortKey);
      if (va === null || vb === null) return Number(va === null) - Number(vb === null);
      const cmp =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb));
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [baseFiltered, statusFilter, sortKey, sortDir]);

  /** Filters tucked away in the mobile filter sheet (status has its own chip row). */
  const sheetFilterCount = [
    fitFilter !== ALL,
    categoryFilter !== ALL,
    sourceFilter !== ALL,
    deadlineSoon,
    appliedOnly,
    sortKey !== null,
  ].filter(Boolean).length;

  const resetSheet = () => {
    setFitFilter(ALL);
    setCategoryFilter(ALL);
    setSourceFilter(ALL);
    setDeadlineSoon(false);
    setAppliedOnly(false);
    setSortKey(null);
    setSortDir("asc");
  };

  const reset = () => {
    setSearch("");
    setStatusFilter(ALL);
    resetSheet();
  };

  return {
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    fitFilter,
    setFitFilter,
    categoryFilter,
    setCategoryFilter,
    sourceFilter,
    setSourceFilter,
    deadlineSoon,
    setDeadlineSoon,
    appliedOnly,
    setAppliedOnly,
    sortKey,
    sortDir,
    toggleSort,
    setSort,
    categories,
    sources,
    statusCounts,
    baseCount: baseFiltered.length,
    visibleApplications,
    sheetFilterCount,
    resetSheet,
    reset,
  };
}

export type ApplicationFilters = ReturnType<typeof useApplicationFilters>;
