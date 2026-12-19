import { AuditLog } from "@prisma/client";
import { prisma } from "../config/prisma";

export class AuditLogRepository {
  async create(data: {
    businessId: string;
    userId: string;
    searchedPhoneHash: string;
  }): Promise<AuditLog> {
    return prisma.auditLog.create({
      data,
    });
  }

  async reserveLookup(businessId: string, dayStart: Date, limit: number): Promise<number | null> {
    const [reservation] = await prisma.$queryRaw<Array<{ used: number }>>`
      INSERT INTO "DailyLookupQuota" ("businessId", "dayStart", "used")
      SELECT ${businessId}, ${dayStart}, COUNT(*)::int + 1
      FROM "AuditLog"
      WHERE "businessId" = ${businessId} AND "createdAt" >= ${dayStart}
      HAVING COUNT(*) < ${limit}
      ON CONFLICT ("businessId", "dayStart") DO UPDATE
      SET "used" = "DailyLookupQuota"."used" + 1
      WHERE "DailyLookupQuota"."used" < ${limit}
      RETURNING "used"
    `;
    return reservation?.used ?? null;
  }

  async countLookupsSince(businessId: string, since: Date): Promise<number> {
    const quota = await prisma.dailyLookupQuota.findUnique({
      where: { businessId_dayStart: { businessId, dayStart: since } },
      select: { used: true },
    });
    if (quota) return quota.used;

    return prisma.auditLog.count({
      where: {
        businessId,
        createdAt: { gte: since },
      },
    });
  }

  async listByBusinessId(businessId: string, limit: number = 25): Promise<AuditLog[]> {
    return prisma.auditLog.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }
}

export const auditLogRepository = new AuditLogRepository();
