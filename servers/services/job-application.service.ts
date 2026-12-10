import prisma from "@/lib/prisma";
import {
  ApplicationSource,
  ApplicationStatus,
  FitLevel,
  Prisma,
} from "@/generated/prisma";
import { parseDateKey, todayKey } from "@/lib/dates";
import { isAppliedStatus } from "@/lib/job-labels";

export type JobApplicationData = {
  company: string;
  position: string;
  externalId?: string | null;
  foundAt?: Date;
  postedAt?: Date | null;
  sourcePlatform?: string | null;
  location?: string | null;
  category?: string | null;
  fit?: FitLevel | null;
  requirements?: string | null;
  deadline?: Date | null;
  salary?: string | null;
  jobUrl?: string | null;
  status?: ApplicationStatus;
  appliedAt?: Date | null;
  statusUpdatedAt?: Date;
  notes?: string | null;
  source?: ApplicationSource;
  rawDumpText?: string | null;
};

export type JobApplicationPatch = Partial<JobApplicationData>;

export const SORT_FIELDS = ["foundAt", "postedAt", "deadline", "statusUpdatedAt"] as const;

export type JobApplicationFilters = {
  status?: ApplicationStatus;
  fit?: FitLevel;
  category?: string;
  sourcePlatform?: string;
  /** Hanya yang deadline-nya terisi dan <= tanggal ini. */
  deadlineBefore?: Date;
  search?: string;
};

export type JobApplicationListOptions = JobApplicationFilters & {
  sort?: (typeof SORT_FIELDS)[number];
  direction?: "asc" | "desc";
  take?: number;
  skip?: number;
};

const INCLUDE = { attachments: { orderBy: { createdAt: "asc" as const } } };

function toWhere(filters: JobApplicationFilters): Prisma.JobApplicationWhereInput {
  const insensitive = (value: string) => ({ equals: value, mode: "insensitive" as const });
  const contains = (value: string) => ({ contains: value, mode: "insensitive" as const });
  const { status, fit, category, sourcePlatform, deadlineBefore, search } = filters;

  return {
    ...(status ? { status } : {}),
    ...(fit ? { fit } : {}),
    ...(category ? { category: insensitive(category) } : {}),
    ...(sourcePlatform ? { sourcePlatform: insensitive(sourcePlatform) } : {}),
    ...(deadlineBefore ? { deadline: { lte: deadlineBefore } } : {}),
    ...(search
      ? {
          OR: [
            { company: contains(search) },
            { position: contains(search) },
            { location: contains(search) },
            { category: contains(search) },
            { requirements: contains(search) },
            { externalId: contains(search) },
          ],
        }
      : {}),
  };
}

/** Tanggal apply diisi otomatis (hari ini, WIB) saat status pertama kali berarti
 * "sudah dilamar" dan belum ada tanggalnya. */
function autoAppliedAt(status: ApplicationStatus | undefined, appliedAt: Date | null | undefined) {
  return status && isAppliedStatus(status) && !appliedAt ? parseDateKey(todayKey())! : undefined;
}

async function nextNumber(db: Prisma.TransactionClient) {
  const { _max } = await db.jobApplication.aggregate({ _max: { number: true } });
  return (_max.number ?? 0) + 1;
}

function createData(data: JobApplicationData, number: number) {
  return {
    ...data,
    number,
    appliedAt: data.appliedAt ?? autoAppliedAt(data.status, data.appliedAt) ?? null,
  };
}

export function isUniqueViolation(error: unknown, field?: string) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }
  // Letak nama kolom berbeda antar versi/driver adapter, jadi cari di seluruh meta.
  return !field || JSON.stringify(error.meta ?? {}).includes(field);
}

export const JobApplicationService = {
  async list({ sort, direction = "desc", take, skip, ...filters }: JobApplicationListOptions = {}) {
    return prisma.jobApplication.findMany({
      where: toWhere(filters),
      include: INCLUDE,
      orderBy: sort
        ? [
            // foundAt/statusUpdatedAt wajib terisi; Prisma hanya menerima `nulls` di kolom nullable.
            sort === "postedAt" || sort === "deadline"
              ? { [sort]: { sort: direction, nulls: "last" } }
              : { [sort]: direction },
            { number: "desc" },
          ]
        : { number: direction },
      take,
      skip,
    });
  },

  async count(filters: JobApplicationFilters = {}) {
    return prisma.jobApplication.count({ where: toWhere(filters) });
  },

  async countByStatus() {
    const rows = await prisma.jobApplication.groupBy({ by: ["status"], _count: { _all: true } });
    const counts = Object.fromEntries(
      Object.values(ApplicationStatus).map((status) => [status, 0]),
    ) as Record<ApplicationStatus, number>;
    for (const row of rows) counts[row.status] = row._count._all;
    return counts;
  },

  async getByNumber(number: number) {
    return prisma.jobApplication.findUnique({ where: { number }, include: INCLUDE });
  },

  async getByExternalId(externalId: string) {
    return prisma.jobApplication.findUnique({ where: { externalId }, include: INCLUDE });
  },

  async nextNumber() {
    return nextNumber(prisma);
  },

  /** Assigns the next `number` (max + 1). Two writers at the same moment can race to
   * the same number — the unique constraint rejects the loser, which retries. */
  async create(data: JobApplicationData) {
    for (let attempt = 1; ; attempt++) {
      const number = await nextNumber(prisma);
      try {
        return await prisma.jobApplication.create({ data: createData(data, number) });
      } catch (error) {
        if (!isUniqueViolation(error, "number") || attempt >= 5) throw error;
      }
    }
  },

  /** Partial update. `statusUpdatedAt` di-set ulang hanya kalau status benar-benar berubah. */
  async update(id: string, patch: JobApplicationPatch) {
    return prisma.$transaction(async (tx) => {
      const current = await tx.jobApplication.findUniqueOrThrow({
        where: { id },
        select: { status: true, appliedAt: true },
      });
      const statusChanged = patch.status !== undefined && patch.status !== current.status;
      // `patch.appliedAt === null` berarti user sengaja mengosongkan tanggalnya.
      const stamped =
        statusChanged && patch.appliedAt === undefined
          ? autoAppliedAt(patch.status, current.appliedAt)
          : undefined;

      return tx.jobApplication.update({
        where: { id },
        data: {
          ...patch,
          ...(stamped ? { appliedAt: stamped } : {}),
          ...(statusChanged ? { statusUpdatedAt: patch.statusUpdatedAt ?? new Date() } : {}),
        },
      });
    });
  },

  /** Dedupe lewat `externalId` (import spreadsheet & scraper). Entri baru dibuat
   * utuh. Entri lama hanya diperbarui data lowongannya, dan nilai kosong tidak
   * menimpa. Progres milik user (status, tanggal, catatan) tidak disentuh kecuali
   * `overwriteProgress`. Kirim `db` untuk menjalankannya di dalam transaksi. */
  async upsertByExternalId(
    data: JobApplicationData & { externalId: string },
    {
      db = prisma,
      overwriteProgress = false,
    }: { db?: Prisma.TransactionClient; overwriteProgress?: boolean } = {},
  ) {
    const existing = await db.jobApplication.findUnique({
      where: { externalId: data.externalId },
      select: { id: true, status: true, number: true },
    });

    if (!existing) {
      const application = await db.jobApplication.create({
        data: createData(data, await nextNumber(db)),
      });
      return { application, created: true };
    }

    const { status, appliedAt, statusUpdatedAt, notes, foundAt, source, rawDumpText, ...posting } =
      data;
    const progress = overwriteProgress
      ? { status, appliedAt, notes, foundAt, source, rawDumpText }
      : {};
    const statusChanged = overwriteProgress && status !== undefined && status !== existing.status;
    const patch = Object.fromEntries(
      Object.entries({ ...posting, ...progress }).filter(([, value]) => value != null),
    );

    const application = await db.jobApplication.update({
      where: { id: existing.id },
      data: {
        ...patch,
        ...(overwriteProgress && statusUpdatedAt
          ? { statusUpdatedAt }
          : statusChanged
            ? { statusUpdatedAt: new Date() }
            : {}),
      },
    });
    return { application, created: false };
  },

  async delete(id: string) {
    return prisma.jobApplication.delete({ where: { id }, include: INCLUDE });
  },

  /** Ringkasan untuk "/me" di bot WhatsApp. "Nearest wawancara" memakai `appliedAt`
   * saat statusnya INTERVIEW — tidak ada field `interviewAt` terpisah. */
  async getOverview() {
    const [total, counts, latest, nearestInterview] = await Promise.all([
      prisma.jobApplication.count(),
      JobApplicationService.countByStatus(),
      prisma.jobApplication.findFirst({ orderBy: { number: "desc" } }),
      prisma.jobApplication.findFirst({
        where: {
          status: ApplicationStatus.INTERVIEW,
          appliedAt: { gte: parseDateKey(todayKey())! },
        },
        orderBy: { appliedAt: "asc" },
      }),
    ]);

    const applied = Object.values(ApplicationStatus)
      .filter(isAppliedStatus)
      .reduce((sum, status) => sum + counts[status], 0);

    return { total, applied, wishlisted: counts.WISHLIST, latest, nearestInterview };
  },

  async addAttachment(applicationId: string, file: { url: string; key: string; name: string }) {
    return prisma.jobApplicationAttachment.create({ data: { applicationId, ...file } });
  },

  async getAttachment(attachmentId: string) {
    return prisma.jobApplicationAttachment.findUnique({ where: { id: attachmentId } });
  },

  async deleteAttachment(attachmentId: string) {
    return prisma.jobApplicationAttachment.delete({ where: { id: attachmentId } });
  },
};
