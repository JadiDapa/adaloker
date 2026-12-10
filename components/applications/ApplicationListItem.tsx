"use client";

import { Ban, CalendarClock, Check, ChevronDown, ListChecks, MapPin, Trash2, Wallet } from "lucide-react";
import { Monogram } from "@/components/shared/Monogram";
import { useSwipeAction } from "@/hooks/use-swipe-action";
import { shortAgo } from "@/lib/relative-time";
import { deadlineState, formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { FitBadge, StatusBadge, statusLabel } from "./StatusBadge";
import { QUICK_ADVANCE, useBoard } from "./board-context";
import type { Application } from "./types";

/** Width of the two trailing swipe actions (Not interested + Delete). */
const REVEAL_WIDTH = 168;
/** One loker in the mobile list: a compact card designed for touch, not a
 * squeezed table row. Tap → detail sheet, tap the status chip → status sheet,
 * swipe left → Not interested / Delete, swipe right → quick advance. */
export function ApplicationListItem({
  application,
}: {
  application: Application;
}) {
  const { actions, openDetail, openStatus, swipeOpenId, setSwipeOpenId } = useBoard();
  const status = application.status;
  const quickNext = QUICK_ADVANCE[status];

  const { offset, isDragging, handlers } = useSwipeAction({
    open: swipeOpenId === application.id,
    onOpenChange: (open) =>
      setSwipeOpenId(open ? application.id : swipeOpenId === application.id ? null : swipeOpenId),
    revealWidth: REVEAL_WIDTH,
    onSwipeRight: () =>
      quickNext ? actions.setStatus(application, quickNext) : openStatus(application.id),
  });

  const handleTap = () => {
    if (swipeOpenId) {
      setSwipeOpenId(null);
      return;
    }
    openDetail(application.id);
  };

  const meta = [
    application.location && (
      <span key="loc" className="inline-flex min-w-0 items-center gap-1">
        <MapPin className="size-3 shrink-0" />
        <span className="truncate">{application.location}</span>
      </span>
    ),
    application.salary && (
      <span key="sal" className="inline-flex min-w-0 items-center gap-1">
        <Wallet className="size-3 shrink-0" />
        <span className="truncate">{application.salary}</span>
      </span>
    ),
    application.sourcePlatform && (
      <span key="src" className="truncate">
        {application.sourcePlatform}
      </span>
    ),
  ].filter(Boolean);

  const showRightHint = offset > 0;

  return (
    <li className="relative [contain-intrinsic-size:auto_9rem] [content-visibility:auto]">
      {/* Leading quick action, revealed by swiping right */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 flex items-center rounded-3xl pl-5 text-sm font-semibold text-white transition-opacity",
          quickNext ? "bg-status-applied" : "bg-primary",
          showRightHint ? "opacity-100" : "opacity-0",
        )}
      >
        {quickNext ? <Check className="mr-2 size-5" /> : <ListChecks className="mr-2 size-5" />}
        {quickNext ? "Mark dilamar" : "Change status"}
      </div>

      {/* Trailing actions, revealed by swiping left */}
      <div
        className={cn(
          "absolute inset-y-0 right-0 flex items-stretch gap-2 py-1 pr-1 transition-opacity",
          offset < 0 ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        style={{ width: REVEAL_WIDTH }}
      >
        <button
          type="button"
          onClick={() => {
            setSwipeOpenId(null);
            actions.markNotInterested(application);
          }}
          className="bg-status-not-interested flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-medium text-white"
        >
          <Ban className="size-5" />
          Skip
        </button>
        <button
          type="button"
          onClick={() => {
            setSwipeOpenId(null);
            actions.requestDelete(application);
          }}
          className="bg-destructive flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-medium text-white"
        >
          <Trash2 className="size-5" />
          Delete
        </button>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label={`${application.company}, ${application.position}`}
        onClick={handleTap}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleTap();
          }
        }}
        {...handlers}
        style={{ transform: `translate3d(${offset}px,0,0)` }}
        className={cn(
          "neu-raised-sm relative flex touch-pan-y gap-3 rounded-3xl p-3.5 outline-none focus-visible:neu-focus-ring",
          !isDragging && "transition-transform duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)]",
          !isDragging && offset === 0 && "neu-press",
          status === "NOT_INTERESTED" && "opacity-60",
        )}
      >
        <Monogram text={application.company} />

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate leading-snug font-semibold">{application.company}</p>
              <p className="text-muted-foreground truncate text-sm leading-snug">
                {application.position}
              </p>
            </div>
            <button
              type="button"
              aria-label={`Status: ${statusLabel(status)}. Change status`}
              onClick={(e) => {
                e.stopPropagation();
                if (swipeOpenId) {
                  setSwipeOpenId(null);
                  return;
                }
                openStatus(application.id);
              }}
              className="-m-3 flex shrink-0 items-center gap-0.5 rounded-full p-3 active:opacity-60"
            >
              <StatusBadge status={status} />
              <ChevronDown className="text-muted-foreground size-3.5" />
            </button>
          </div>

          {meta.length > 0 && (
            <div className="text-muted-foreground mt-1.5 flex min-w-0 items-center gap-x-2.5 overflow-hidden text-xs">
              {meta}
            </div>
          )}

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {application.fit && <FitBadge fit={application.fit} />}
              {application.deadline && (
                <span
                  className={cn(
                    "text-muted-foreground inline-flex min-w-0 items-center gap-1 truncate text-xs",
                    deadlineState(application.deadline) === "past" && "text-destructive",
                    deadlineState(application.deadline) === "soon" &&
                      "text-status-interview font-semibold",
                  )}
                >
                  <CalendarClock className="size-3 shrink-0" />
                  {formatDate(application.deadline)}
                </span>
              )}
            </div>
            <span
              className="text-muted-foreground shrink-0 font-mono text-[0.6875rem] tabular-nums"
              suppressHydrationWarning
            >
              #{application.number} · {shortAgo(application.foundAt)}
            </span>
          </div>
        </div>
      </div>
    </li>
  );
}
