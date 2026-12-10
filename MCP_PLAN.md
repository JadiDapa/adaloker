> **Usang (2026-12-10).** Aplikasi sekarang single-user: tidak ada grup/akun,
> `MCP_GROUP_ID`/`MCP_ACCOUNT_ID`, maupun `ApplicationMemberStatus`, dan ada tool
> `upsert_job`. Lihat README ("MCP server") dan `mcp-server/`. Isi di bawah hanya arsip.

# Plan: MCP server untuk data loker (job-tracker-ss)

Repo: C:\codes\projects\job-tracker\job-tracker-ss (branch master). Baca CLAUDE.md dan AGENTS.md dulu, ikuti konvensinya.
Note: tsconfig.json punya perubahan uncommitted yang bukan dari task ini. Jangan di-revert dan jangan ikut di-commit.

## Tujuan
MCP server (stdio) supaya Claude Code / Claude Desktop bisa baca dan edit data loker di Postgres. Hanya model JobApplication dan ApplicationMemberStatus. Tidak ada SQL bebas, tidak ada delete.

## Fakta schema (prisma/schema.prisma)
- Prisma client output: generated/prisma. Client dibuat di lib/prisma.ts (adapter-pg). Reuse, jangan buat client baru.
- JobApplication: id (cuid), groupId, number (Int, urut per grup, unique [groupId, number], max+1, tidak pernah dipakai ulang), createdById, company, position, location?, jobUrl?, salary?, sourcePlatform? (free text), notes? (HTML dari Tiptap), source (MANUAL | AI_DUMP | URL_DUMP), rawDumpText?, createdAt, updatedAt.
- Status ada di ApplicationMemberStatus, per anggota (unique [applicationId, accountId]): status (WISHLIST, APPLIED, OA, INTERVIEW, OFFER, REJECTED, GHOSTED, WITHDRAWN, NOT_INTERESTED), appliedAt?. Baris dibuat lazily lewat upsert. Tidak ada baris = WISHLIST.
- Board bersifat shared per grup: semua anggota grup lihat dan edit semua loker. createdBy hanya atribusi.
- Jangan sentuh: Account (selain baca id/name untuk resolve), attachment, PersonalProfile, ApplicationLetter, ProfileDocument, Group, GroupMember.

## Langkah 0: baca dulu sebelum menulis
1. servers/services/ (terutama JobApplicationService). Reuse logika yang ada, terutama alokasi `number` dan upsert status, supaya aturannya tidak diduplikasi. Kalau service tidak bisa diimpor tanpa Next/Clerk (cek apakah ada import next/headers atau @clerk/nextjs), tulis query Prisma sendiri dan tiru aturannya persis.
2. servers/validators/ untuk validator zod yang bisa dipakai ulang.
3. whatsapp-bot/index.ts untuk pola entry script berbasis tsx dan cara memuat dotenv. Tiru polanya.
4. lib/prisma.ts, dan cek apakah ia aman diimpor dari script non-Next.

## Struktur file
- mcp-server/index.ts: entry, stdio transport.
- mcp-server/tools.ts: definisi tool (kalau index.ts jadi panjang).
- package.json: tambah script `"mcp:jobs": "tsx mcp-server/index.ts"`. Tambah dependency `@modelcontextprotocol/sdk` (versi terbaru yang kompatibel dengan zod 4 yang sudah ada). Gunakan zod yang sudah ada.
- README: tambah bagian pendek "MCP server" berisi cara menjalankan dan mendaftarkan.

## Konfigurasi dan scoping
- Env: MCP_GROUP_ID (wajib, id grup yang boleh diakses) dan MCP_ACCOUNT_ID (wajib, akun yang dianggap actor untuk createdBy dan status). Muat DATABASE_URL dari .env lewat dotenv, sama seperti prisma.config.ts.
- Saat start, validasi: grup ada, akun anggota grup itu. Kalau tidak, exit dengan pesan jelas ke stderr.
- Semua query WAJIB filter `groupId = MCP_GROUP_ID`. Tool tidak menerima groupId dari argumen.
- Jangan pernah console.log ke stdout (merusak protokol stdio). Log ke stderr saja.
- Jangan print DATABASE_URL atau secret apa pun.

## Tool (6)
Referensi loker lewat `number` (#1, #2), bukan cuid, sama seperti bot WhatsApp.

Baca:
1. list_jobs: filter opsional status (enum, status milik actor), company (contains, case-insensitive), query (company/position/location), limit (default 20, max 100), offset. Output ringkas: number, company, position, location, sourcePlatform, status actor, appliedAt, updatedAt. Urut number desc.
2. get_job(number): detail lengkap kecuali rawDumpText. Sertakan status semua anggota (nama + status + appliedAt). notes dikembalikan sebagai teks, strip tag HTML untuk output.
3. count_by_status: jumlah loker per status untuk actor (loker tanpa baris = WISHLIST). Opsi `all_members: boolean` untuk breakdown per anggota.

Tulis (semua punya `dry_run: boolean`, default false. Kalau true, kembalikan perubahan yang akan terjadi tanpa menyimpan):
4. add_job: company, position wajib. Opsional location, jobUrl, salary, sourcePlatform, notes. source = MANUAL. number = max+1 per grup di dalam transaksi (handle race lewat retry saat unique violation). createdById = actor. Buat juga ApplicationMemberStatus WISHLIST untuk actor hanya jika service yang ada juga melakukannya.
5. update_job(number, fields): allowlist field yang boleh: company, position, location, jobUrl, salary, sourcePlatform, notes. Tolak field lain. Kembalikan diff sebelum dan sesudah. notes yang diterima plain text, simpan sebagai `<p>…</p>` (escape HTML) supaya cocok dengan Tiptap.
6. update_status(number, status, appliedAt?): upsert ApplicationMemberStatus untuk actor saja. Kalau status berubah ke APPLIED dan appliedAt kosong, isi hari ini, kecuali service yang ada punya aturan lain (ikuti service). Tidak bisa mengubah status anggota lain.

Tidak dibuat: delete_job, SQL bebas, akses attachment dan akun.

## Error handling
- Nomor tidak ada: error jelas "Loker #N tidak ditemukan di grup ini".
- Validasi input dengan zod, pesan error dalam bahasa Indonesia atau Inggris yang singkat.
- Semua tool tulis dalam prisma.$transaction.

## Verifikasi (wajib dijalankan, laporkan output asli)
1. `npx tsc --noEmit` dan `npm run lint` tanpa error baru.
2. Jalankan server dan uji dengan MCP Inspector: `npx @modelcontextprotocol/inspector npx tsx mcp-server/index.ts` (atau kirim JSON-RPC manual via stdin). Cek tools/list menampilkan 6 tool.
3. Uji tiap tool terhadap database dev: list, get, count, lalu add_job dengan dry_run true (cek tidak ada baris baru), lalu add_job asli, update_job, update_status pada loker uji itu.
4. Bersihkan data uji. Karena tidak ada tool delete, hapus loker uji lewat prisma langsung dengan konfirmasi ke user dulu.
5. Pastikan DATABASE_URL mengarah ke database dev (cek host saja, jangan tampilkan password) sebelum menjalankan tool tulis. Kalau bukan localhost, STOP dan tanya user.

## Pendaftaran di Claude (tunjukkan perintah, jangan jalankan tanpa persetujuan user)
Claude Code:
claude mcp add jobs --scope user -e MCP_GROUP_ID=<id> -e MCP_ACCOUNT_ID=<id> -- npx tsx C:/codes/projects/job-tracker/job-tracker-ss/mcp-server/index.ts

Claude Desktop: entri setara di claude_desktop_config.json (command npx, args tsx + path absolut, env sama).
Untuk mencari MCP_GROUP_ID dan MCP_ACCOUNT_ID, sediakan query SELECT sederhana di README atau minta user.

## Batasan kerja
- Jangan ubah schema.prisma dan jangan buat migration.
- Jangan sentuh .env, jangan commit secret.
- Commit hanya file mcp-server/, package.json, package-lock.json, README. Satu commit, pesan singkat. Jangan push tanpa diminta.
- Kalau ada keputusan yang tidak tercakup di sini, pilih opsi paling konservatif dan catat di laporan akhir.

## Laporan akhir
Singkat: file yang dibuat, hasil tiap verifikasi (output asli), perintah pendaftaran, dan hal yang belum beres.
