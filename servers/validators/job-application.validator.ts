import { z } from "zod";
import { ApplicationStatus, FitLevel } from "@/generated/prisma";
import { parseDateKey, toDateKey } from "@/lib/dates";
import { normalizeSourcePlatform } from "@/lib/source-platform";
import type { ExtractedJobApplication } from "@/lib/ai/parse-job-dump";

export const ApplicationStatusValues = Object.values(ApplicationStatus) as [
  ApplicationStatus,
  ...ApplicationStatus[],
];

export const FitLevelValues = Object.values(FitLevel) as [FitLevel, ...FitLevel[]];

const optionalText = (max: number) => z.string().trim().max(max).optional();

const dateKey = z
  .string()
  .trim()
  .refine((v) => v === "" || parseDateKey(v) !== null, "Tanggal harus berformat YYYY-MM-DD")
  .optional();

/** Bentuk form: semuanya string, "" berarti kosong. */
export const JobApplicationFormSchema = z.object({
  company: z.string().trim().min(1, "Company is required").max(200),
  position: z.string().trim().min(1, "Position is required").max(200),
  externalId: optionalText(100),
  location: optionalText(200),
  category: optionalText(100),
  fit: z.enum(["", ...FitLevelValues]).optional(),
  requirements: optionalText(20000),
  foundAt: dateKey,
  postedAt: dateKey,
  deadline: dateKey,
  salary: optionalText(200),
  jobUrl: optionalText(2000),
  /** Free text (e.g. "Jobstreet", "Glints") — not an enum, so new platforms need no migration. */
  sourcePlatform: optionalText(100),
  status: z.enum(ApplicationStatusValues),
  appliedAt: dateKey,
  notes: optionalText(20000),
});

export type JobApplicationFormDTO = z.infer<typeof JobApplicationFormSchema>;

/** Patch sebagian — hanya field yang dikirim yang diubah. */
export const JobApplicationPatchSchema = JobApplicationFormSchema.partial();

export type JobApplicationPatchDTO = z.infer<typeof JobApplicationPatchSchema>;

/** Form -> bentuk yang diterima JobApplicationService. Field yang tidak dikirim
 * tetap tidak ada; string kosong jadi null. */
export function toApplicationPatch(dto: JobApplicationPatchDTO) {
  const text = (v: string | undefined) => (v === undefined ? undefined : v || null);
  const date = (v: string | undefined) => (v === undefined ? undefined : parseDateKey(v));

  return {
    company: dto.company,
    position: dto.position,
    externalId: text(dto.externalId),
    location: text(dto.location),
    category: text(dto.category),
    fit: dto.fit === undefined ? undefined : dto.fit || null,
    requirements: text(dto.requirements),
    // foundAt tidak boleh null di database: kosong = biarkan.
    foundAt: date(dto.foundAt) ?? undefined,
    postedAt: date(dto.postedAt),
    deadline: date(dto.deadline),
    salary: text(dto.salary),
    jobUrl: text(dto.jobUrl),
    sourcePlatform:
      dto.sourcePlatform === undefined ? undefined : normalizeSourcePlatform(dto.sourcePlatform),
    status: dto.status,
    appliedAt: date(dto.appliedAt),
    notes: text(dto.notes),
  };
}

export function toApplicationData(dto: JobApplicationFormDTO) {
  return { ...toApplicationPatch(dto), company: dto.company, position: dto.position };
}

export const EMPTY_JOB_FORM: JobApplicationFormDTO = {
  company: "",
  position: "",
  externalId: "",
  location: "",
  category: "",
  fit: "",
  requirements: "",
  foundAt: "",
  postedAt: "",
  deadline: "",
  salary: "",
  jobUrl: "",
  sourcePlatform: "",
  status: "WISHLIST",
  appliedAt: "",
  notes: "",
};

/** Hasil ekstraksi AI -> isi form (untuk direview sebelum disimpan). */
export function extractedToForm(extracted: ExtractedJobApplication): JobApplicationFormDTO {
  const date = (v: string | null) => {
    const parsed = parseDateKey(v?.slice(0, 10));
    return parsed ? toDateKey(parsed) : "";
  };

  return {
    ...EMPTY_JOB_FORM,
    company: extracted.company,
    position: extracted.position,
    location: extracted.location ?? "",
    category: extracted.category ?? "",
    requirements: extracted.requirements ?? "",
    postedAt: date(extracted.postedAt),
    deadline: date(extracted.deadline),
    salary: extracted.salary ?? "",
    jobUrl: extracted.jobUrl ?? "",
    sourcePlatform: extracted.sourcePlatform ?? "",
    status: extracted.status,
    appliedAt: date(extracted.appliedAt),
    notes: extracted.notes ?? "",
  };
}

export const ApplicationAttachmentSchema = z.object({
  url: z.string().url(),
  key: z.string().min(1),
  name: z.string().min(1),
});

export const AiDumpSchema = z.object({
  text: z.string().trim().min(1, "Paste something to parse").max(20000),
});

export type AiDumpDTO = z.infer<typeof AiDumpSchema>;

export const UrlDumpSchema = z.object({
  url: z.string().trim().min(1, "Paste a job URL").url("That doesn't look like a valid URL").max(2000),
});

export type UrlDumpDTO = z.infer<typeof UrlDumpSchema>;
