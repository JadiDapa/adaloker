"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/clerk-session";
import { isUniqueViolation, JobApplicationService } from "@/servers/services/job-application.service";
import { parseJobDump, type ExtractedJobApplication } from "@/lib/ai/parse-job-dump";
import { fetchPageText } from "@/lib/fetch-page-text";
import {
  AiDumpSchema,
  ApplicationAttachmentSchema,
  UrlDumpSchema,
  JobApplicationFormSchema,
  JobApplicationPatchSchema,
  toApplicationData,
  toApplicationPatch,
  type JobApplicationFormDTO,
  type JobApplicationPatchDTO,
} from "@/servers/validators/job-application.validator";
import { ApplicationSource } from "@/generated/prisma";
import { utapi } from "@/lib/uploadthing";

export type ActionResult<T = void> =
  | ({ ok: true; message: string } & (T extends void ? { data?: undefined } : { data: T }))
  | { ok: false; error: string };

const DUPLICATE_ID: ActionResult = { ok: false, error: "ID Unik itu sudah dipakai entri lain" };

/** `dump` diisi saat entri berasal dari AI dump / URL. */
export async function createJobApplication(
  input: JobApplicationFormDTO,
  dump?: { rawText: string; source: "AI_DUMP" | "URL_DUMP" },
): Promise<ActionResult> {
  await requireOwner();

  const parsed = JobApplicationFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid data" };
  }

  try {
    await JobApplicationService.create({
      ...toApplicationData(parsed.data),
      source:
        dump?.source === "URL_DUMP"
          ? ApplicationSource.URL_DUMP
          : dump
            ? ApplicationSource.AI_DUMP
            : ApplicationSource.MANUAL,
      rawDumpText: dump?.rawText,
    });
  } catch (error) {
    if (isUniqueViolation(error, "externalId")) return DUPLICATE_ID;
    throw error;
  }

  revalidatePath("/");

  return { ok: true, message: "Application added" };
}

/** Parses free-form pasted text into structured fields via AI — does not save anything yet. */
export async function parseJobApplicationDump(
  text: string,
): Promise<ActionResult<ExtractedJobApplication>> {
  await requireOwner();

  const parsed = AiDumpSchema.safeParse({ text });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  try {
    const extracted = await parseJobDump(parsed.data.text);
    return { ok: true, message: "Parsed", data: extracted };
  } catch {
    return { ok: false, error: "Could not parse that text. Try pasting more context, or fill the form manually." };
  }
}

/** Fetches a job posting URL and parses it into structured fields via AI — does not
 * save anything yet. Best-effort: sites that block server-side fetches or require
 * login (e.g. LinkedIn) may fail or return incomplete data. */
export async function parseJobApplicationUrl(
  url: string,
): Promise<ActionResult<ExtractedJobApplication>> {
  await requireOwner();

  const parsed = UrlDumpSchema.safeParse({ url });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid URL" };
  }

  let pageText: string;
  try {
    pageText = await fetchPageText(parsed.data.url);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Couldn't fetch that page.",
    };
  }

  if (!pageText.trim()) {
    return { ok: false, error: "That page had no readable text to extract from." };
  }

  try {
    const extracted = await parseJobDump(pageText);
    return {
      ok: true,
      message: "Parsed",
      data: { ...extracted, jobUrl: extracted.jobUrl ?? parsed.data.url },
    };
  } catch {
    return {
      ok: false,
      error: "Could not parse that page. Try pasting the details as text instead, or fill the form manually.",
    };
  }
}

/** Updates any subset of fields, including status and applied date. */
export async function updateJobApplication(
  id: string,
  input: JobApplicationPatchDTO,
): Promise<ActionResult> {
  await requireOwner();

  const parsed = JobApplicationPatchSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid data" };
  }

  try {
    await JobApplicationService.update(id, toApplicationPatch(parsed.data));
  } catch (error) {
    if (isUniqueViolation(error, "externalId")) return DUPLICATE_ID;
    throw error;
  }

  revalidatePath("/");

  return { ok: true, message: "Application updated" };
}

export async function deleteJobApplication(id: string): Promise<ActionResult> {
  await requireOwner();

  const deleted = await JobApplicationService.delete(id);
  const keys = deleted.attachments.map((a) => a.key);
  if (keys.length) await utapi.deleteFiles(keys).catch(() => {});

  revalidatePath("/");

  return { ok: true, message: "Application deleted" };
}

/** Called after the client-side UploadThing upload finishes — just records the result. */
export async function attachApplicationFile(
  applicationId: string,
  file: { url: string; key: string; name: string },
): Promise<ActionResult> {
  await requireOwner();

  const parsed = ApplicationAttachmentSchema.safeParse(file);
  if (!parsed.success) return { ok: false, error: "Invalid file" };

  await JobApplicationService.addAttachment(applicationId, parsed.data);

  revalidatePath("/");

  return { ok: true, message: "Attachment added" };
}

export async function deleteApplicationAttachment(attachmentId: string): Promise<ActionResult> {
  await requireOwner();

  const attachment = await JobApplicationService.getAttachment(attachmentId);
  if (attachment) {
    await utapi.deleteFiles(attachment.key).catch(() => {});
    await JobApplicationService.deleteAttachment(attachmentId);
  }

  revalidatePath("/");

  return { ok: true, message: "Attachment removed" };
}
