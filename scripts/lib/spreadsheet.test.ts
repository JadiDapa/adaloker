// Jalankan: npx tsx --test scripts/lib/spreadsheet.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCsv, parseSpreadsheet } from "./spreadsheet";

const HEADER =
  "ID Unik,Tanggal Ditemukan,Tanggal Posting,Sumber,Posisi,Perusahaan,Lokasi,Kategori Bidang,Kecocokan,Persyaratan,Deadline,Gaji,Link,Status,Tanggal Dilamar,Tanggal Update Status,Catatan ";

test("parseCsv: koma, newline, dan kutip ganda di dalam field", () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","baris1\nbaris ""2"""\r\n'), [
    ["a", "b"],
    ["x, y", 'baris1\nbaris "2"'],
  ]);
});

test("parseSpreadsheet: mapping kolom", () => {
  const { rows, warnings, errors } = parseSpreadsheet(
    `${HEADER}\nA-1,2026-12-07,2026-12-06,disnakerja.com,Engineer,"PT <X>, Tbk",Tidak disebut,MEP,Paling cocok,,akhir bulan,,https://x,Dilamar,2026-12-07,2026-12-08,a & b\n`,
  );
  assert.deepEqual([warnings.length, errors.length], [1, 0]);
  const [row] = rows;
  assert.equal(row.sourcePlatform, "Disnakerja");
  assert.equal(row.company, "PT <X>, Tbk");
  assert.equal(row.location, null);
  assert.equal(row.fit, "BEST");
  assert.equal(row.status, "APPLIED");
  assert.equal(row.deadline, null);
  assert.equal(row.foundAt?.toISOString(), "2026-12-07T00:00:00.000Z");
  assert.equal(row.notes, "<p>a &amp; b</p><p>Deadline: akhir bulan</p>");
});

test("parseSpreadsheet: ID duplikat ditolak", () => {
  const line = "A-1,,,,P,C,,,,,,,,Baru,,,";
  const { rows, errors } = parseSpreadsheet(`${HEADER}\n${line}\n${line}\n`);
  assert.equal(rows.length, 1);
  assert.equal(errors.length, 1);
});
