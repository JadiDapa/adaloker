"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import {
  deleteJobApplication,
  updateJobApplication,
} from "@/app/action/job-application.action";
import type { ApplicationStatus } from "@/generated/prisma";
import { parseDateKey, todayKey } from "@/lib/dates";
import { haptics } from "@/lib/haptics";
import { isAppliedStatus } from "@/lib/job-labels";
import {
  toApplicationPatch,
  type JobApplicationPatchDTO,
} from "@/servers/validators/job-application.validator";
import type { Application } from "./types";

type OptimisticAction = { id: string; patch: JobApplicationPatchDTO };

/** Mirrors JobApplicationService.update so the optimistic row matches the saved one. */
function applyOptimistic(apps: Application[], action: OptimisticAction): Application[] {
  return apps.map((app) => {
    if (app.id !== action.id) return app;

    const patch = Object.fromEntries(
      Object.entries(toApplicationPatch(action.patch)).filter(([, value]) => value !== undefined),
    ) as Partial<Application>;
    const next = { ...app, ...patch };

    if (next.status !== app.status) {
      next.statusUpdatedAt = new Date();
      if (patch.appliedAt === undefined && !app.appliedAt && isAppliedStatus(next.status)) {
        next.appliedAt = parseDateKey(todayKey());
      }
    }
    return next;
  });
}

/** How long a delete can be undone before the server call is made. */
const UNDO_WINDOW_MS = 5000;

/** Status a quick swipe-right moves a loker to: wishlist → applied. Other
 * statuses have no single obvious "next" step, so the swipe opens the picker. */
export const QUICK_ADVANCE: Partial<Record<ApplicationStatus, ApplicationStatus>> = {
  WISHLIST: "APPLIED",
};

/** Optimistic board state + every mutation the board's views share. Status and
 * field edits show instantly and roll back on their own if the server action
 * fails; deletes wait out a 5s Undo toast before the server call is made. */
function useBoardState(serverApplications: Application[]) {
  const [, startTransition] = useTransition();
  const [optimisticApps, addOptimistic] = useOptimistic(serverApplications, applyOptimistic);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());

  const applications = useMemo(
    () => (hiddenIds.size ? optimisticApps.filter((a) => !hiddenIds.has(a.id)) : optimisticApps),
    [optimisticApps, hiddenIds],
  );

  const setHidden = useCallback((id: string, hidden: boolean) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (hidden) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const save = useCallback(
    (app: Application, patch: JobApplicationPatchDTO) => {
      startTransition(async () => {
        addOptimistic({ id: app.id, patch });
        const result = await updateJobApplication(app.id, patch);
        if (!result.ok) toast.error(result.error);
      });
    },
    [addOptimistic],
  );

  const setStatus = useCallback(
    (app: Application, status: ApplicationStatus) => {
      haptics.tap();
      save(app, { status });
    },
    [save],
  );

  const markNotInterested = useCallback(
    (app: Application) => {
      const previous = app.status;
      if (previous === "NOT_INTERESTED") return;
      setStatus(app, "NOT_INTERESTED");
      toast(`Marked "${app.company}" as not interested`, {
        action: { label: "Undo", onClick: () => setStatus(app, previous) },
      });
    },
    [setStatus],
  );

  /** Ids whose delete is waiting on the Undo window, so a second trigger (or the
   * toast firing both onDismiss and onAutoClose) never deletes twice. */
  const pendingDeletes = useRef(new Map<string, { cancelled: boolean; done: boolean }>());

  const requestDelete = useCallback(
    (app: Application) => {
      if (pendingDeletes.current.has(app.id)) return;
      const entry = { cancelled: false, done: false };
      pendingDeletes.current.set(app.id, entry);
      setHidden(app.id, true);
      haptics.warning();

      const commit = () => {
        if (entry.cancelled || entry.done) return;
        entry.done = true;
        window.clearTimeout(timer);
        startTransition(async () => {
          const result = await deleteJobApplication(app.id);
          pendingDeletes.current.delete(app.id);
          if (!result.ok) {
            setHidden(app.id, false);
            toast.error(result.error);
          }
        });
      };

      // Our own timer, not the toast's: sonner pauses its countdown while the
      // toaster is hovered or the tab is hidden, which would stall the delete.
      const timer = window.setTimeout(commit, UNDO_WINDOW_MS);

      toast(`Deleted "${app.company}"`, {
        description: app.position,
        duration: UNDO_WINDOW_MS,
        action: {
          label: "Undo",
          onClick: () => {
            entry.cancelled = true;
            window.clearTimeout(timer);
            pendingDeletes.current.delete(app.id);
            setHidden(app.id, false);
          },
        },
        // Swiping the toast away = "yes, delete it now".
        onDismiss: commit,
      });
    },
    [setHidden],
  );

  const actions = useMemo(
    () => ({ save, setStatus, markNotInterested, requestDelete }),
    [save, setStatus, markNotInterested, requestDelete],
  );

  return { applications, actions };
}

export type BoardActions = ReturnType<typeof useBoardState>["actions"];

type BoardContextValue = {
  actions: BoardActions;
  /** Opens the detail sheet / status sheet for an application id. */
  openDetail: (id: string) => void;
  openStatus: (id: string) => void;
  /** Only one list row may have its swipe actions revealed at a time. */
  swipeOpenId: string | null;
  setSwipeOpenId: (id: string | null) => void;
};

const BoardContext = createContext<BoardContextValue | null>(null);

export function useBoard() {
  const ctx = useContext(BoardContext);
  if (!ctx) throw new Error("useBoard must be used inside <BoardProvider>");
  return ctx;
}

export { BoardContext, useBoardState };
