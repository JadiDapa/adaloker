/**
 * Parser murni untuk export CSV spreadsheet "job tracker". Sengaja tanpa Prisma
 * (hanya import tipe), supaya dry-run tidak butuh database.
 */
import type { ApplicationStatus, FitLevel } from "@/generated/prisma";
import { parseDateKey } from "@/lib/dates";
import { textToHtml } from "@/lib/html-text";
import { normalizeSourcePlatform } from "@/lib/source-platform";

/** RFC 4180: field berkutip boleh berisi koma, newline, dan `""`. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && field.trim() === "") {
      field = "";
      quoted = true;
    } else if (c === ",") {
      row.push(field.trim());
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) throw new Error("CSV rusak: ada tanda kutip yang tidak ditutup");
  if (field !== "" || row.length) {
    row.push(field.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((value) => value !== ""));
}

const HEADERS = [
  "ID Unik",
  "Tanggal Ditemukan",
  "Tanggal Posting",
  "Sumber",
  "Posisi",
  "Perusahaan",
  "Lokasi",
  "Kategori Bidang",
  "Kecocokan",
  "Persyaratan",
  "Deadline",
  "Gaji",
  "Link",
  "Status",
  "Tanggal Dilamar",
  "Tanggal Update Status",
  "Catatan",
] as const;

type Header = (typeof HEADERS)[number];

const STATUS: Record<string, ApplicationStatus> = {
  baru: "WISHLIST",
  dilamar: "APPLIED",
  expired: "EXPIRED",
};

const FIT: Record<string, FitLevel> = {
  "paling cocok": "BEST",
  "cocok sebagian": "PARTIAL",
  "kurang cocok": "WEAK",
};

const UNSTATED = new Set(["tidak disebut", "tidak tertulis", "-"]);

export type ImportRow = {
  externalId: string;
  foundAt?: Date;
  postedAt: Date | null;
  sourcePlatform: string | null;
  position: string;
  company: string;
  location: string | null;
  category: string | null;
  fit: FitLevel | null;
  requirements: string | null;
  deadline: Date | null;
  salary: string | null;
  jobUrl: string | null;
  status: ApplicationStatus;
  appliedAt: Date | null;
  statusUpdatedAt?: Date;
  notes: string | null;
  source: "SCRAPER";
};

export type Issue = { line: number; externalId: string; message: string };

export type ParseResult = {
  rows: ImportRow[];
  warnings: Issue[];
  /** Baris yang tidak bisa diimpor; `--apply` menolak jalan kalau ada. */
  errors: Issue[];
};

export function parseSpreadsheet(csv: string): ParseResult {
  const [header, ...records] = parseCsv(csv);
  if (!header) throw new Error("CSV kosong");

  const columns = new Map(header.map((name, index) => [name.trim(), index]));
  const missing = HEADERS.filter((name) => !columns.has(name));
  if (missing.length) throw new Error(`Kolom tidak ditemukan: ${missing.join(", ")}`);

  const result: ParseResult = { rows: [], warnings: [], errors: [] };
  const seen = new Set<string>();

  records.forEach((record, index) => {
    // Nomor baris spreadsheet (baris 1 = header).
    const line = index + 2;
    const get = (name: Header) => record[columns.get(name)!]?.trim() ?? "";
    const externalId = get("ID Unik");
    const warn = (message: string) => result.warnings.push({ line, externalId, message });
    const fail = (message: string) => result.errors.push({ line, externalId, message });

    const position = get("Posisi");
    const company = get("Perusahaan");
    if (!externalId) return fail("ID Unik kosong (import ulang akan menduplikasi)");
    if (seen.has(externalId)) return fail("ID Unik duplikat");
    seen.add(externalId);
    if (!position || !company) return fail("Posisi atau Perusahaan kosong");

    const date = (name: Header) => {
      const raw = get(name);
      if (!raw) return null;
      const parsed = parseDateKey(raw);
      if (!parsed) warn(`${name} bukan tanggal YYYY-MM-DD: "${raw}"`);
      return parsed;
    };

    const optional = (name: Header) => {
      const value = get(name);
      return value && !UNSTATED.has(value.toLowerCase()) ? value : null;
    };

    let status = STATUS[get("Status").toLowerCase()];
    if (!status) {
      warn(`Status tidak dikenal: "${get("Status")}", dipakai Baru`);
      status = "WISHLIST";
    }

    const fitText = get("Kecocokan");
    const fit = FIT[fitText.toLowerCase()] ?? null;
    if (fitText && !fit) warn(`Kecocokan tidak dikenal: "${fitText}"`);

    const noteLines = [get("Catatan")];
    const deadlineText = get("Deadline");
    const isoDate = deadlineText.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    const deadline = parseDateKey(isoDate);
    if (deadlineText && deadlineText !== isoDate) {
      warn(`Deadline tidak baku: "${deadlineText}" (teks asli disimpan di catatan)`);
      noteLines.push(`Deadline: ${deadlineText}`);
    }

    const notes = noteLines.filter(Boolean).join("\n");
    const foundAt = date("Tanggal Ditemukan") ?? undefined;

    result.rows.push({
      externalId,
      foundAt,
      postedAt: date("Tanggal Posting"),
      sourcePlatform: normalizeSourcePlatform(get("Sumber")),
      position,
      company,
      location: optional("Lokasi"),
      category: optional("Kategori Bidang"),
      fit,
      requirements: optional("Persyaratan"),
      deadline,
      salary: optional("Gaji"),
      jobUrl: optional("Link"),
      status,
      appliedAt: date("Tanggal Dilamar"),
      statusUpdatedAt: date("Tanggal Update Status") ?? foundAt,
      notes: notes ? textToHtml(notes) : null,
      source: "SCRAPER",
    });
  });

  return result;
}
