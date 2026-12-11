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

  async countLookupsSince(businessId: string, since: Date): Promise<number> {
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
