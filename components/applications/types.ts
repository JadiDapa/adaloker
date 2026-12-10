import type { JobApplication } from "@/generated/prisma";

export type Attachment = { id: string; url: string; name: string };

export type Application = JobApplication & { attachments: Attachment[] };
