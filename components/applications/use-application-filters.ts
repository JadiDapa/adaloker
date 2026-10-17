"use client";

import { useMemo, useState } from "react";
import { ApplicationStatusValues } from "@/servers/validators/job-application.validator";
import type { ApplicationStatus } from "@/generated/prisma";
import type { Application } from "./types";

export const STATUS_FILTER_ALL = "ALL" as const;
export type StatusFilter = typeof STATUS_FILTER_ALL | ApplicationStatus;
export const ADDED_BY_FILTER_ALL = "ALL" as const;
export const APPLIED_FILTER_ALL = "ALL" as const;
export type AppliedFilter = typeof APPLIED_FILTER_ALL | "APPLIED" | "NOT_APPLIED";
export type SortDirection = "asc" | "desc";
export type SortKey =
  | "company"
  | "position"
  | "status"
  | "sourcePlatform"
  | "salary"
  | "appliedUsers"
  | "addedBy";

export const SORT_LABELS: Record<SortKey, string> = {
  company: "Company",
  position: "Position",
  status: "Your status",
  sourcePlatform: "Source",
  salary: "Salary",
  appliedUsers: "Applied users",
  addedBy: "Added by",
};

/** A member with no status row is treated as WISHLIST (see CLAUDE.md). */
export function getMyStatus(app: Application, viewerAccountId: string): ApplicationStatus {
  return app.memberStatuses.find((m) => m.accountId === viewerAccountId)?.status ?? "WISHLIST";
}

export function getMyAppliedAt(app: Application, viewerAccountId: string) {
  return app.memberStatuses.find((m) => m.accountId === viewerAccountId)?.appliedAt ?? null;
}

/** Extracts a comparable value for each sortable column — numeric where it
 * makes sense (salary, headcount) so sorting is by magnitude, not lexical
 * string order. */
function getSortValue(app: Application, viewerAccountId: string, key: SortKey): string | number {
  switch (key) {
    case "company":
      return app.company.toLowerCase();
    case "position":
      return app.position.toLowerCase();
    case "status":
      return ApplicationStatusValues.indexOf(getMyStatus(app, viewerAccountId));
    case "sourcePlatform":
      return (app.sourcePlatform ?? "").toLowerCase();
    case "salary": {
      const digits = (app.salary ?? "").replace(/[^0-9]/g, "");
      return digits ? Number(digits) : -Infinity;
    }
    case "appliedUsers":
      return app.memberStatuses.filter((m) => m.status !== "WISHLIST").length;
    case "addedBy":
      return app.createdBy.name.toLowerCase();
  }
}

/** Search / filter / sort state for the board — shared by the desktop table and
 * the mobile list so both views always show the same rows. */
export function useApplicationFilters(applications: Application[], viewerAccountId: string) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(STATUS_FILTER_ALL);
  const [addedByFilter, setAddedByFilter] = useState<string>(ADDED_BY_FILTER_ALL);
  const [appliedFilter, setAppliedFilter] = useState<AppliedFilter>(APPLIED_FILTER_ALL);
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

  const creators = useMemo(() => {
    const byId = new Map(applications.map((app) => [app.createdBy.id, app.createdBy]));
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [applications]);

  /** Everything except the status filter — the status chips show counts over this
   * set, so each chip says how many rows you'd get by tapping it. */
  const baseFiltered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return applications.filter((app) => {
      const matchesSearch =
        !query ||
        [app.company, app.position, app.location ?? "", app.salary ?? "", app.sourcePlatform ?? ""]
          .some((field) => field.toLowerCase().includes(query)) ||
        `#${app.number}` === query;
      const matchesAddedBy =
        addedByFilter === ADDED_BY_FILTER_ALL || app.createdBy.id === addedByFilter;
      const myStatus = getMyStatus(app, viewerAccountId);
      const matchesApplied =
        appliedFilter === APPLIED_FILTER_ALL ||
        (appliedFilter === "APPLIED" ? myStatus !== "WISHLIST" : myStatus === "WISHLIST");
      return matchesSearch && matchesAddedBy && matchesApplied;
    });
  }, [applications, search, addedByFilter, appliedFilter, viewerAccountId]);

  const statusCounts = useMemo(() => {
    const counts = Object.fromEntries(ApplicationStatusValues.map((s) => [s, 0])) as Record<
      ApplicationStatus,
      number
    >;
    for (const app of baseFiltered) counts[getMyStatus(app, viewerAccountId)]++;
    return counts;
  }, [baseFiltered, viewerAccountId]);

  const visibleApplications = useMemo(() => {
    const filtered =
      statusFilter === STATUS_FILTER_ALL
        ? baseFiltered
        : baseFiltered.filter((app) => getMyStatus(app, viewerAccountId) === statusFilter);

    if (!sortKey) return filtered;

    return [...filtered].sort((a, b) => {
      const va = getSortValue(a, viewerAccountId, sortKey);
      const vb = getSortValue(b, viewerAccountId, sortKey);
      const cmp =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb));
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [baseFiltered, statusFilter, sortKey, sortDir, viewerAccountId]);

  /** Filters tucked away in the mobile filter sheet (status has its own chip row). */
  const sheetFilterCount =
    (addedByFilter !== ADDED_BY_FILTER_ALL ? 1 : 0) +
    (appliedFilter !== APPLIED_FILTER_ALL ? 1 : 0) +
    (sortKey ? 1 : 0);

  const isFiltered =
    search.trim() !== "" || statusFilter !== STATUS_FILTER_ALL || sheetFilterCount > 0;

  const reset = () => {
    setSearch("");
    setStatusFilter(STATUS_FILTER_ALL);
    setAddedByFilter(ADDED_BY_FILTER_ALL);
    setAppliedFilter(APPLIED_FILTER_ALL);
    setSortKey(null);
    setSortDir("asc");
  };

  return {
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    addedByFilter,
    setAddedByFilter,
    appliedFilter,
    setAppliedFilter,
    sortKey,
    sortDir,
    toggleSort,
    setSort,
    creators,
    statusCounts,
    baseCount: baseFiltered.length,
    visibleApplications,
    sheetFilterCount,
    isFiltered,
    reset,
  };
}

export type ApplicationFilters = ReturnType<typeof useApplicationFilters>;
