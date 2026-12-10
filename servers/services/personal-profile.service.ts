import prisma from "@/lib/prisma";
import { emptyProfileForm } from "@/lib/profile-defaults";
import type { Prisma } from "@/generated/prisma";

export type PersonalProfileData = {
  personalData: Prisma.InputJsonValue;
  contactInfo: Prisma.InputJsonValue;
  educations: Prisma.InputJsonValue;
  workExperience: Prisma.InputJsonValue;
  organizations: Prisma.InputJsonValue;
  skills: Prisma.InputJsonValue;
  languages: Prisma.InputJsonValue;
  rawDumpText?: string | null;
};

/** Profil singleton: satu baris saja. */
const WHERE = { id: "singleton" };

export const PersonalProfileService = {
  /** Dibuat (dengan field default) saat pertama kali diakses. */
  async get() {
    return prisma.personalProfile.upsert({
      where: WHERE,
      update: {},
      create: { ...WHERE, ...emptyProfileForm() },
      include: { documents: { orderBy: { createdAt: "asc" } } },
    });
  },

  async upsert(data: PersonalProfileData) {
    return prisma.personalProfile.upsert({
      where: WHERE,
      update: data,
      create: { ...WHERE, ...data },
    });
  },

  async setResume(resume: { resumeUrl: string; resumeName: string; resumeKey: string }) {
    return prisma.personalProfile.upsert({
      where: WHERE,
      update: resume,
      create: { ...WHERE, ...emptyProfileForm(), ...resume },
    });
  },

  async clearResume() {
    return prisma.personalProfile.update({
      where: WHERE,
      data: { resumeUrl: null, resumeName: null, resumeKey: null },
    });
  },

  async addDocument(doc: { label: string; url: string; key: string; name: string }) {
    const profile = await PersonalProfileService.get();
    return prisma.profileDocument.create({ data: { profileId: profile.id, ...doc } });
  },

  async removeDocument(documentId: string) {
    const doc = await prisma.profileDocument.findUnique({ where: { id: documentId } });
    if (!doc) return null;

    await prisma.profileDocument.delete({ where: { id: documentId } });
    return doc;
  },
};
