/**
 * Import export CSV spreadsheet ke JobApplication. Default dry-run (tidak
 * menyentuh database sama sekali).
 *
 *   npm run import:sheet -- <csv-path>            # parse + validasi + ringkasan
 *   npm run import:sheet -- <csv-path> --apply    # tulis (upsert by ID Unik)
 *
 * Aman diulang: entri lama hanya diperbarui data lowongannya. Status, tanggal,
 * dan catatan yang sudah ada di database tidak ditimpa, kecuali dengan
 * --overwrite-progress.
 */
import { readFile } from "node:fs/promises";
import { parseSpreadsheet, type ImportRow, type Issue } from "./lib/spreadsheet";

function tally(rows: ImportRow[], pick: (row: ImportRow) => string | null) {
  const counts: Record<string, number> = {};
  for (const row of rows) {
    const key = pick(row) ?? "(kosong)";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([key, n]) => `${key}=${n}`)
    .join(", ");
}

function printIssues(title: string, issues: Issue[]) {
  console.log(`${title}: ${issues.length}`);
  for (const { line, externalId, message } of issues) {
    console.log(`  baris ${line} ${externalId}: ${message}`);
  }
}

async function apply(rows: ImportRow[], overwriteProgress: boolean) {
  // Diimpor hanya di sini: dry-run tidak boleh memuat Prisma / butuh DATABASE_URL.
  const { config } = await import("dotenv");
  config({ quiet: true });
  const { default: prisma } = await import("@/lib/prisma");
  const { JobApplicationService } = await import("@/servers/services/job-application.service");

  try {
    let created = 0;
    await prisma.$transaction(
      async (db) => {
        // Berurutan: `number` mengikuti urutan CSV (kronologis).
        for (const row of rows) {
          const result = await JobApplicationService.upsertByExternalId(row, {
            db,
            overwriteProgress,
          });
          if (result.created) created++;
        }
      },
      { maxWait: 10_000, timeout: 180_000 },
    );
    console.log(`Selesai: ${created} dibuat, ${rows.length - created} diperbarui.`);
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const flags = args.filter((a) => a.startsWith("--"));
  const csvPath = args.find((a) => !a.startsWith("--"));
  const unknown = flags.filter((f) => !["--apply", "--dry-run", "--overwrite-progress"].includes(f));
  if (!csvPath || unknown.length || (flags.includes("--apply") && flags.includes("--dry-run"))) {
    throw new Error(
      "Pemakaian: import-spreadsheet <csv-path> [--dry-run | --apply] [--overwrite-progress]",
    );
  }

  const { rows, warnings, errors } = parseSpreadsheet(await readFile(csvPath, "utf8"));

  console.log(`Baris valid: ${rows.length}`);
  console.log(`Status: ${tally(rows, (r) => r.status)}`);
  console.log(`Kecocokan: ${tally(rows, (r) => r.fit)}`);
  console.log(`Sumber: ${tally(rows, (r) => r.sourcePlatform)}`);
  console.log(`ID Unik duplikat: ${errors.filter((e) => e.message.includes("duplikat")).length}`);
  printIssues("Peringatan", warnings);
  printIssues("Error", errors);

  if (!flags.includes("--apply")) {
    console.log("Dry-run: tidak ada yang ditulis. Tambahkan --apply untuk menyimpan.");
    if (errors.length) process.exitCode = 1;
    return;
  }
  if (errors.length) throw new Error("Perbaiki baris error dulu; tidak ada yang ditulis.");

  await apply(rows, flags.includes("--overwrite-progress"));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
