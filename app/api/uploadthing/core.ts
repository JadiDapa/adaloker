import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { z } from "zod";
import { getOwnerState } from "@/lib/clerk-session";

const f = createUploadthing();

async function requireOwnerUpload() {
  const { state } = await getOwnerState();
  if (state !== "owner") throw new UploadThingError("Unauthorized");
}

export const uploadRouter = {
  /** Resume/CV PDF on the private Personal Data Hold profile. */
  resumeUploader: f({ pdf: { maxFileSize: "8MB", maxFileCount: 1 } })
    .middleware(async () => {
      await requireOwnerUpload();
      return {};
    })
    .onUploadComplete(async ({ file }) => {
      return { url: file.ufsUrl, key: file.key, name: file.name };
    }),

  /** Arbitrary labeled documents (KTP, ijazah, transkrip nilai, photo, etc.) on the
   * private Personal Data Hold profile -- label/type isn't restricted here, the user
   * picks it client-side (see components/profile/DocumentsCard.tsx). */
  profileDocumentUploader: f({
    pdf: { maxFileSize: "8MB", maxFileCount: 1 },
    image: { maxFileSize: "8MB", maxFileCount: 1 },
  })
    .middleware(async () => {
      await requireOwnerUpload();
      return {};
    })
    .onUploadComplete(async ({ file }) => {
      return { url: file.ufsUrl, key: file.key, name: file.name };
    }),

  /** Attachments (offer letters, screenshots, etc.) on a job application. */
  applicationAttachmentUploader: f({
    pdf: { maxFileSize: "8MB", maxFileCount: 5 },
    image: { maxFileSize: "8MB", maxFileCount: 5 },
  })
    .input(z.object({ applicationId: z.string() }))
    .middleware(async ({ input }) => {
      await requireOwnerUpload();

      return { applicationId: input.applicationId };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      return {
        applicationId: metadata.applicationId,
        url: file.ufsUrl,
        key: file.key,
        name: file.name,
      };
    }),
} satisfies FileRouter;

export type UploadRouter = typeof uploadRouter;
