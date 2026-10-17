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
  updateJobApplicationFields,
  updateMyApplicationStatus,
} from "@/app/action/job-application.action";
import type { ApplicationStatus } from "@/generated/prisma";
import { haptics } from "@/lib/haptics";
import { getMyAppliedAt, getMyStatus } from "./use-application-filters";
import type { Application } from "./types";

export type EditableAppField =
  | "company"
  | "position"
  | "location"
  | "jobUrl"
  | "salary"
  | "sourcePlatform";

export type Viewer = { id: string; name: string; imageUrl: string | null };

type OptimisticAction =
  | {
      type: "status";
      id: string;
      viewer: Viewer;
      status?: ApplicationStatus;
      appliedAt?: Date | null;
    }
  | { type: "field"; id: string; field: EditableAppField; value: string };

function applyOptimistic(apps: Application[], action: OptimisticAction): Application[] {
  return apps.map((app) => {
    if (app.id !== action.id) return app;

    if (action.type === "field") {
      const value =
        action.field === "company" || action.field === "position"
          ? action.value
          : action.value || null;
      return { ...app, [action.field]: value };
    }

    const existing = app.memberStatuses.find((m) => m.accountId === action.viewer.id);
    const next = {
      accountId: action.viewer.id,
      account: action.viewer,
      status: action.status ?? existing?.status ?? "WISHLIST",
      appliedAt: action.appliedAt !== undefined ? action.appliedAt : (existing?.appliedAt ?? null),
    };
    return {
      ...app,
      memberStatuses: existing
        ? app.memberStatuses.map((m) => (m.accountId === action.viewer.id ? next : m))
        : [...app.memberStatuses, next],
    };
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
function useBoardState(groupId: string, viewer: Viewer, serverApplications: Application[]) {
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

  const setStatus = useCallback(
    (app: Application, status: ApplicationStatus, appliedAt?: string) => {
      const stampToday =
        appliedAt === undefined && status !== "WISHLIST" && !getMyAppliedAt(app, viewer.id);
      const appliedAtValue = stampToday ? new Date().toISOString().slice(0, 10) : appliedAt;
      haptics.tap();
      startTransition(async () => {
        addOptimistic({
          type: "status",
          id: app.id,
          viewer,
          status,
          appliedAt: appliedAtValue !== undefined ? (appliedAtValue ? new Date(appliedAtValue) : null) : undefined,
        });
        const result = await updateMyApplicationStatus(groupId, app.id, {
          status,
          ...(appliedAtValue !== undefined ? { appliedAt: appliedAtValue } : {}),
        });
        if (!result.ok) toast.error(result.error);
      });
    },
    [groupId, viewer, addOptimistic],
  );

  const setAppliedAt = useCallback(
    (app: Application, value: string) => {
      startTransition(async () => {
        addOptimistic({
          type: "status",
          id: app.id,
          viewer,
          appliedAt: value ? new Date(value) : null,
        });
        const result = await updateMyApplicationStatus(groupId, app.id, { appliedAt: value });
        if (!result.ok) toast.error(result.error);
      });
    },
    [groupId, viewer, addOptimistic],
  );

  const saveField = useCallback(
    (app: Application, field: EditableAppField, value: string) => {
      startTransition(async () => {
        addOptimistic({ type: "field", id: app.id, field, value });
        const result = await updateJobApplicationFields(groupId, app.id, { [field]: value });
        if (!result.ok) toast.error(result.error);
      });
    },
    [groupId, addOptimistic],
  );

  const markNotInterested = useCallback(
    (app: Application) => {
      const previous = getMyStatus(app, viewer.id);
      if (previous === "NOT_INTERESTED") return;
      setStatus(app, "NOT_INTERESTED");
      toast(`Marked "${app.company}" as not interested`, {
        action: { label: "Undo", onClick: () => setStatus(app, previous) },
      });
    },
    [setStatus, viewer.id],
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
          const result = await deleteJobApplication(groupId, app.id);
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
    [groupId, setHidden],
  );

  const actions = useMemo(
    () => ({ setStatus, setAppliedAt, saveField, markNotInterested, requestDelete }),
    [setStatus, setAppliedAt, saveField, markNotInterested, requestDelete],
  );

  return { applications, actions };
}

export type BoardActions = ReturnType<typeof useBoardState>["actions"];

type BoardContextValue = {
  groupId: string;
  viewer: Viewer;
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
