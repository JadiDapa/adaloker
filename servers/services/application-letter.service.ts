import prisma from "@/lib/prisma";
import { emptyProfileForm } from "@/lib/profile-defaults";
import { PersonalProfileService } from "@/servers/services/personal-profile.service";

/** How long a generated letter (DB row + PDF file) is kept before it's purged. */
export const LETTER_RETENTION_DAYS = 7;

export function letterExpiresAt(from: Date = new Date()) {
  return new Date(from.getTime() + LETTER_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

/** Id profil singleton (lihat PersonalProfileService). */
const PROFILE_ID = "singleton";

export const ApplicationLetterService = {
  async getTemplate() {
    const profile = await prisma.personalProfile.findUnique({
      where: { id: PROFILE_ID },
      select: { letterTemplate: true },
    });
    return profile?.letterTemplate ?? null;
  },

  async saveTemplate(template: string) {
    return prisma.personalProfile.upsert({
      where: { id: PROFILE_ID },
      update: { letterTemplate: template },
      create: { id: PROFILE_ID, ...emptyProfileForm(), letterTemplate: template },
    });
  },

  async create(data: {
    date: Date;
    companyName: string;
    position: string;
    content: string;
    pdfUrl: string;
    pdfKey: string;
    pdfName: string;
  }) {
    const profile = await PersonalProfileService.get();

    return prisma.applicationLetter.create({
      data: { profileId: profile.id, ...data, expiresAt: letterExpiresAt() },
    });
  },

  /** Live (non-expired) letters, newest first. Does not delete expired ones itself --
   * callers purge those first (see the action layer's `purgeExpiredLetters`, which
   * also needs to delete the UploadThing files). */
  async listActive() {
    return prisma.applicationLetter.findMany({
      where: { expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
  },

  /** Expired letters -- fetched so the caller can delete their UploadThing files
   * before removing the DB rows. */
  async listExpired() {
    return prisma.applicationLetter.findMany({ where: { expiresAt: { lte: new Date() } } });
  },

  async deleteMany(ids: string[]) {
    if (ids.length === 0) return;
    await prisma.applicationLetter.deleteMany({ where: { id: { in: ids } } });
  },

  async delete(letterId: string) {
    const letter = await prisma.applicationLetter.findUnique({ where: { id: letterId } });
    if (!letter) return null;

    await prisma.applicationLetter.delete({ where: { id: letterId } });
    return letter;
  },
};
