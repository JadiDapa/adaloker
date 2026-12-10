"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PullToRefresh } from "@/components/shared/PullToRefresh";
import { ApplicationStats, type StatTarget } from "./ApplicationStats";
import { ApplicationsTable } from "./ApplicationsTable";
import { ApplicationList } from "./ApplicationList";
import { MobileBoardToolbar } from "./MobileBoardToolbar";
import { BoardFilterSheet } from "./BoardFilterSheet";
import { StatusActionSheet } from "./StatusActionSheet";
import { ApplicationDetailSheet } from "./ApplicationDetailSheet";
import { BoardContext, useBoardState } from "./board-context";
import { useApplicationFilters } from "./use-application-filters";
import type { Application } from "./types";

/** Which row a sheet shows. Closing clears `openId` but keeps `shownId`, so the
 * sheet can finish its close animation showing that row instead of going blank.
 * (Ids, not row objects: optimistic rows are new objects on every render.) */
function useSheetTarget() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [shownId, setShownId] = useState<string | null>(null);
  const open = useCallback((id: string) => {
    setOpenId(id);
    setShownId(id);
  }, []);
  const close = useCallback(() => setOpenId(null), []);
  return { openId, shownId, open, close };
}

/**
 * The job board. Owns optimistic data, filters and which sheet is open,
 * and renders both views: the table on desktop (`lg+`) and the compact list +
 * bottom sheets below that. Both views read the same filtered rows.
 */
export function ApplicationsBoard({
  applications: serverApplications,
}: {
  applications: Application[];
}) {
  const { applications, actions } = useBoardState(serverApplications);
  const filters = useApplicationFilters(applications);

  const detail = useSheetTarget();
  const status = useSheetTarget();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [swipeOpenId, setSwipeOpenId] = useState<string | null>(null);

  const detailApp = applications.find((a) => a.id === detail.shownId) ?? null;
  const statusApp = applications.find((a) => a.id === status.shownId) ?? null;

  // A row deleted while its sheet is open closes the sheet.
  const detailGone = detail.openId !== null && detailApp === null;
  const closeDetail = detail.close;
  useEffect(() => {
    if (detailGone) closeDetail();
  }, [detailGone, closeDetail]);

  const context = useMemo(
    () => ({
      actions,
      openDetail: detail.open,
      openStatus: status.open,
      swipeOpenId,
      setSwipeOpenId,
    }),
    [actions, detail.open, status.open, swipeOpenId],
  );

  const handleStatSelect = (target: StatTarget) => {
    filters.reset();
    if (target === "applied") filters.setAppliedOnly(true);
    if (target === "offer") filters.setStatusFilter("OFFER");
  };

  return (
    <BoardContext.Provider value={context}>
      <ApplicationStats
        applications={applications}
        onSelect={handleStatSelect}
      />

      <MobileBoardToolbar filters={filters} onOpenFilters={() => setFiltersOpen(true)} />

      <PullToRefresh className="lg:hidden">
        <ApplicationList
          applications={filters.visibleApplications}
          totalCount={applications.length}
          grouped={!filters.sortKey}
          onClearFilters={filters.reset}
        />
      </PullToRefresh>

      <ApplicationsTable
        filters={filters}
        hasApplications={applications.length > 0}
      />

      <ApplicationDetailSheet
        application={detailApp}
        open={detail.openId !== null && detailApp !== null}
        onOpenChange={(open) => !open && detail.close()}
      />
      <StatusActionSheet
        application={statusApp}
        open={status.openId !== null && statusApp !== null}
        onOpenChange={(open) => !open && status.close()}
      />
      <BoardFilterSheet filters={filters} open={filtersOpen} onOpenChange={setFiltersOpen} />
    </BoardContext.Provider>
  );
}
