import { Badge } from "@/components/ui/badge";
import type { ApplicationStatus, FitLevel } from "@/generated/prisma";
import { FIT_LABEL, STATUS_LABEL } from "@/lib/job-labels";
import { cn } from "@/lib/utils";

const STATUS_CLASS: Record<ApplicationStatus, string> = {
  WISHLIST: "bg-status-wishlist/15 text-status-wishlist",
  APPLIED: "bg-status-applied/15 text-status-applied",
  OA: "bg-status-oa/15 text-status-oa",
  INTERVIEW: "bg-status-interview/15 text-status-interview",
  OFFER: "bg-status-offer/15 text-status-offer",
  REJECTED: "bg-status-rejected/15 text-status-rejected",
  GHOSTED: "bg-status-ghosted/15 text-status-ghosted",
  WITHDRAWN: "bg-status-withdrawn/15 text-status-withdrawn",
  NOT_INTERESTED: "bg-status-not-interested/15 text-status-not-interested",
  EXPIRED: "bg-status-expired/15 text-status-expired",
};

/** One-line meaning of each status — used in the chart tooltip and the status picker. */
export const STATUS_DESCRIPTION: Record<ApplicationStatus, string> = {
  WISHLIST: "Found, not applied yet",
  APPLIED: "Application submitted",
  OA: "Online assessment stage",
  INTERVIEW: "In the interview loop",
  OFFER: "Offer received",
  REJECTED: "Didn't move forward",
  GHOSTED: "No response after contact",
  WITHDRAWN: "You withdrew this one",
  NOT_INTERESTED: "You decided to skip this one",
  EXPIRED: "Posting closed before you applied",
};

/** Status → categorical chart color, kept in sync with the badge palette above. */
export const STATUS_COLOR_VAR: Record<ApplicationStatus, string> = {
  WISHLIST: "var(--status-wishlist)",
  APPLIED: "var(--status-applied)",
  OA: "var(--status-oa)",
  INTERVIEW: "var(--status-interview)",
  OFFER: "var(--status-offer)",
  REJECTED: "var(--status-rejected)",
  GHOSTED: "var(--status-ghosted)",
  WITHDRAWN: "var(--status-withdrawn)",
  NOT_INTERESTED: "var(--status-not-interested)",
  EXPIRED: "var(--status-expired)",
};

const FIT_CLASS: Record<FitLevel, string> = {
  BEST: "bg-status-offer/15 text-status-offer",
  PARTIAL: "bg-status-interview/15 text-status-interview",
  WEAK: "bg-status-not-interested/15 text-status-not-interested",
};

export function statusLabel(status: ApplicationStatus) {
  return STATUS_LABEL[status];
}

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <Badge className={cn("border-none font-medium", STATUS_CLASS[status])}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

export function FitBadge({ fit }: { fit: FitLevel }) {
  return (
    <Badge className={cn("border-none font-medium", FIT_CLASS[fit])}>{FIT_LABEL[fit]}</Badge>
  );
}
