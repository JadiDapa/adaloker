/**
 * Tool MCP untuk tracker lowongan. Loker dirujuk lewat `number`. Semua tulisan
 * lewat JobApplicationService. Tidak ada delete, SQL bebas, atau lampiran.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ApplicationSource } from "@/generated/prisma";
import { parseDateKey, toDateKey } from "@/lib/dates";
import { htmlToText, textToHtml } from "@/lib/html-text";
import {
  isUniqueViolation,
  JobApplicationService,
  SORT_FIELDS,
} from "@/servers/services/job-application.service";
import {
  ApplicationStatusValues,
  FitLevelValues,
  JobApplicationFormSchema,
  toApplicationData,
  toApplicationPatch,
} from "@/servers/validators/job-application.validator";

/** An error whose message is safe and useful to show to the MCP client. */
class ToolError extends Error {}

const notFound = (number: number) => new ToolError(`Loker #${number} tidak ditemukan`);

async function respond(run: () => Promise<unknown>) {
  try {
    return { content: [{ type: "text" as const, text: JSON.stringify(await run(), null, 2) }] };
  } catch (error) {
    let message = "Terjadi kesalahan database/server. Detail ada di log stderr.";
    if (error instanceof ToolError) {
      message = error.message;
    } else if (isUniqueViolation(error, "externalId")) {
      message = "externalId itu sudah dipakai entri lain";
    } else {
      const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      console.error("[mcp-jobs]", detail.replace(/postgres(ql)?:\/\/\S+/gi, "[DATABASE_URL]"));
    }
    return { content: [{ type: "text" as const, text: message }], isError: true };
  }
}

type Job = NonNullable<Awaited<ReturnType<typeof JobApplicationService.getByNumber>>>;

const day = (date: Date | null) => (date ? toDateKey(date) : null);

function summary(job: Job) {
  return {
    number: job.number,
    externalId: job.externalId,
    company: job.company,
    position: job.position,
    location: job.location,
    category: job.category,
    fit: job.fit,
    sourcePlatform: job.sourcePlatform,
    status: job.status,
    foundAt: day(job.foundAt),
    deadline: day(job.deadline),
    appliedAt: day(job.appliedAt),
  };
}

function detail(job: Job) {
  return {
    ...summary(job),
    postedAt: day(job.postedAt),
    statusUpdatedAt: day(job.statusUpdatedAt),
    requirements: job.requirements,
    salary: job.salary,
    jobUrl: job.jobUrl,
    notes: job.notes ? htmlToText(job.notes) : null,
    source: job.source,
  };
}

const jobNumber = z.number().int().positive().describe("Nomor loker, mis. 12 untuk #12");
const dryRun = z
  .boolean()
  .default(false)
  .describe("true = hanya tampilkan perubahan yang akan terjadi, tanpa menyimpan");
const dateText = z.iso.date().describe("Tanggal YYYY-MM-DD");

// Strict objects: an unknown argument is rejected instead of being silently dropped.
const ListInput = z.strictObject({
  status: z.enum(ApplicationStatusValues).optional(),
  fit: z.enum(FitLevelValues).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  sourcePlatform: z.string().trim().min(1).max(100).optional(),
  deadline_before: dateText.optional().describe("Hanya deadline <= tanggal ini"),
  query: z.string().trim().min(1).max(200).optional().describe("Pencarian teks bebas"),
  sort: z.enum(SORT_FIELDS).optional().describe("Default: nomor loker"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  limit: z.number().int().min(1).max(200).default(20),
  offset: z.number().int().min(0).default(0),
});

/** Field lowongan yang boleh diisi; status/appliedAt lewat update_status. */
const posting = JobApplicationFormSchema.omit({ status: true, appliedAt: true });

const AddInput = posting.extend({ dry_run: dryRun }).strict();

const UpdateInput = z.strictObject({
  number: jobNumber,
  fields: posting
    .partial()
    .strict()
    .describe(
      'Field yang diubah. String kosong mengosongkan field opsional. "notes" berupa teks biasa ' +
        "dan menimpa seluruh catatan lama, termasuk format rich text-nya.",
    ),
  dry_run: dryRun,
});

const StatusInput = z.strictObject({
  number: jobNumber,
  status: z.enum(ApplicationStatusValues),
  appliedAt: dateText.optional(),
  dry_run: dryRun,
});

const UpsertInput = JobApplicationFormSchema.extend({
  externalId: z.string().trim().min(1).max(100),
  status: z.enum(ApplicationStatusValues).default("WISHLIST"),
  dry_run: dryRun,
}).strict();

const plainNotes = (notes: string | null | undefined) => (notes ? textToHtml(notes) : notes);

export function registerTools(server: McpServer) {
  server.registerTool(
    "list_jobs",
    {
      description: "Daftar loker, bisa difilter, diurutkan, dan dipaginasi.",
      inputSchema: ListInput,
      annotations: { readOnlyHint: true },
    },
    ({ query, deadline_before, limit, offset, sort, direction, ...filters }) =>
      respond(async () => {
        const where = {
          ...filters,
          search: query,
          deadlineBefore: parseDateKey(deadline_before) ?? undefined,
        };
        const [total, jobs] = await Promise.all([
          JobApplicationService.count(where),
          JobApplicationService.list({ ...where, sort, direction, take: limit, skip: offset }),
        ]);
        return { total, limit, offset, jobs: jobs.map(summary) };
      }),
  );

  server.registerTool(
    "get_job",
    {
      description: "Detail satu loker.",
      inputSchema: z.strictObject({ number: jobNumber }),
      annotations: { readOnlyHint: true },
    },
    ({ number }) =>
      respond(async () => {
        const job = await JobApplicationService.getByNumber(number);
        if (!job) throw notFound(number);
        return detail(job);
      }),
  );

  server.registerTool(
    "count_by_status",
    {
      description: "Jumlah loker per status.",
      inputSchema: z.strictObject({}),
      annotations: { readOnlyHint: true },
    },
    () =>
      respond(async () => {
        const counts = await JobApplicationService.countByStatus();
        return { total: Object.values(counts).reduce((sum, n) => sum + n, 0), counts };
      }),
  );

  server.registerTool(
    "add_job",
    {
      description: "Tambah loker manual (status awal WISHLIST). notes berupa teks biasa.",
      inputSchema: AddInput,
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    ({ dry_run, ...input }) =>
      respond(async () => {
        const data = {
          ...toApplicationData({ ...input, status: "WISHLIST" }),
          notes: plainNotes(input.notes) || null,
          source: ApplicationSource.MANUAL,
        };

        if (dry_run) {
          return {
            dry_run,
            expectedNumber: await JobApplicationService.nextNumber(),
            willCreate: data,
          };
        }

        const created = await JobApplicationService.create(data);
        return { dry_run, number: created.number };
      }),
  );

  server.registerTool(
    "upsert_job",
    {
      description:
        "Untuk scraper: tambah atau perbarui loker berdasarkan externalId. Pada entri yang " +
        "sudah ada, nilai kosong tidak menimpa dan status/tanggal/catatan tidak diubah.",
      inputSchema: UpsertInput,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    },
    ({ dry_run, ...input }) =>
      respond(async () => {
        const data = {
          ...toApplicationData(input),
          externalId: input.externalId,
          notes: plainNotes(input.notes) || null,
          source: ApplicationSource.SCRAPER,
        };

        if (dry_run) {
          const existing = await JobApplicationService.getByExternalId(input.externalId);
          return {
            dry_run,
            action: existing ? "update" : "create",
            current: existing ? detail(existing) : null,
            input: data,
          };
        }

        const { application, created } = await JobApplicationService.upsertByExternalId(data);
        return { dry_run, created, number: application.number };
      }),
  );

  server.registerTool(
    "update_job",
    {
      description: "Ubah field lowongan. Mengembalikan diff sebelum/sesudah.",
      inputSchema: UpdateInput,
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    ({ number, fields, dry_run }) =>
      respond(async () => {
        const job = await JobApplicationService.getByNumber(number);
        if (!job) throw notFound(number);

        const patch = toApplicationPatch(fields);
        if (fields.notes !== undefined) patch.notes = plainNotes(fields.notes) || null;

        const next: Record<string, unknown> = {};
        const diff: Record<string, { before: unknown; after: unknown }> = {};
        for (const [key, after] of Object.entries(patch)) {
          if (after === undefined) continue;
          const before = job[key as keyof Job];
          if (JSON.stringify(before) === JSON.stringify(after)) continue;
          next[key] = after;
          diff[key] = { before, after };
        }

        const changed = Object.keys(diff).length > 0;
        if (changed && !dry_run) await JobApplicationService.update(job.id, next);
        return { number, dry_run, saved: changed && !dry_run, diff };
      }),
  );

  server.registerTool(
    "update_status",
    {
      description: "Ubah status satu loker. Tanggal apply & tanggal update status diisi otomatis.",
      inputSchema: StatusInput,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    },
    ({ number, status, appliedAt, dry_run }) =>
      respond(async () => {
        const job = await JobApplicationService.getByNumber(number);
        if (!job) throw notFound(number);

        const updated = dry_run
          ? null
          : await JobApplicationService.update(job.id, {
              status,
              ...(appliedAt ? { appliedAt: parseDateKey(appliedAt) } : {}),
            });

        return {
          number,
          company: job.company,
          position: job.position,
          dry_run,
          saved: !dry_run,
          before: { status: job.status, appliedAt: day(job.appliedAt) },
          after: updated
            ? { status: updated.status, appliedAt: day(updated.appliedAt) }
            : { status, appliedAt: appliedAt ?? day(job.appliedAt) },
        };
      }),
  );
}
