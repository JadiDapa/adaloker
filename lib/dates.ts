/** Tanggal "kalender" (found/posted/deadline/applied) disimpan sebagai UTC midnight
 * dari tanggal Asia/Jakarta. WIB tidak punya DST, jadi offset tetap +7 cukup dan
 * server maupun client selalu menghasilkan teks yang sama. */
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** `YYYY-MM-DD` menurut kalender Jakarta. */
export function toDateKey(date: Date): string {
  return new Date(new Date(date).getTime() + JAKARTA_OFFSET_MS).toISOString().slice(0, 10);
}

export function todayKey(now: Date = new Date()) {
  return toDateKey(now);
}

/** `YYYY-MM-DD` -> UTC midnight; null kalau kosong atau bukan tanggal yang valid. */
export function parseDateKey(value: string | null | undefined): Date | null {
  const key = value?.trim();
  if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const date = new Date(`${key}T00:00:00.000Z`);
  // Menolak tanggal yang "bergulir", mis. 2026-02-31.
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== key ? null : date;
}

const FORMATTER = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

export function formatDate(date: Date | null | undefined) {
  return date ? FORMATTER.format(new Date(date)) : "—";
}

/** Selisih hari kalender dari hari ini ke `date` (negatif = sudah lewat). */
export function daysUntil(date: Date, now: Date = new Date()) {
  return Math.round(
    (Date.parse(toDateKey(date)) - Date.parse(todayKey(now))) / DAY_MS,
  );
}

/** Batas "deadline sudah dekat". */
export const DEADLINE_SOON_DAYS = 7;

export type DeadlineState = "past" | "soon" | "later";

export function deadlineState(date: Date, now: Date = new Date()): DeadlineState {
  const days = daysUntil(date, now);
  if (days < 0) return "past";
  return days <= DEADLINE_SOON_DAYS ? "soon" : "later";
}
