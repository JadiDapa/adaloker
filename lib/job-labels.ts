// Label & aturan status/kecocokan. Hanya import tipe: modul ini dipakai client,
// bot, MCP, dan parser import (yang tidak boleh memuat Prisma).
import type { ApplicationStatus, FitLevel } from "@/generated/prisma";

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  WISHLIST: "Baru",
  APPLIED: "Dilamar",
  OA: "Online Assessment",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  REJECTED: "Rejected",
  GHOSTED: "Ghosted",
  WITHDRAWN: "Withdrawn",
  NOT_INTERESTED: "Not interested",
  EXPIRED: "Expired",
};

export const FIT_LABEL: Record<FitLevel, string> = {
  BEST: "Paling cocok",
  PARTIAL: "Cocok sebagian",
  WEAK: "Kurang cocok",
};

/** Status yang berarti lamaran sudah pernah dikirim. */
export const APPLIED_STATUSES: ApplicationStatus[] = [
  "APPLIED",
  "OA",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "GHOSTED",
  "WITHDRAWN",
];

export function isAppliedStatus(status: ApplicationStatus) {
  return APPLIED_STATUSES.includes(status);
}
