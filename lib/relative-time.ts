import { format } from "date-fns";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Compact "time ago" for dense list rows: now, 5m, 3h, 2d, then "Mar 4". Based
 * on elapsed time (not calendar days) so server and client render the same text
 * regardless of time zone. */
export function shortAgo(date: Date, now = Date.now()) {
  const diff = now - new Date(date).getTime();
  if (diff < MINUTE) return "now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h`;
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}d`;
  return format(date, "MMM d");
}

export type AgeBucket = "day" | "week" | "month" | "older";

export const AGE_BUCKET_LABEL: Record<AgeBucket, string> = {
  day: "Last 24 hours",
  week: "This week",
  month: "This month",
  older: "Earlier",
};

export function ageBucket(date: Date, now = Date.now()): AgeBucket {
  const diff = now - new Date(date).getTime();
  if (diff < DAY) return "day";
  if (diff < 7 * DAY) return "week";
  if (diff < 30 * DAY) return "month";
  return "older";
}
