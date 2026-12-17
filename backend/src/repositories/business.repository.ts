import { Business, BusinessStatus } from "@prisma/client";
import { prisma } from "../config/prisma";

export class BusinessRepository {
  async create(data: {
    name: string;
    brnOrUrl: string;
    contactPhone: string;
    joinCode: string;
  }): Promise<Business> {
    return prisma.business.create({
      data: {
        name: data.name,
        brnOrUrl: data.brnOrUrl,
        contactPhone: data.contactPhone,
        joinCode: data.joinCode,
        status: BusinessStatus.VERIFIED,
      },
    });
  }

  async findById(id: string): Promise<Business | null> {
    return prisma.business.findUnique({
      where: { id },
    });
  }

  async findByJoinCode(joinCode: string): Promise<Business | null> {
    return prisma.business.findUnique({
      where: { joinCode: joinCode.trim().toUpperCase() },
    });
  }

  async setJoinCode(id: string, joinCode: string): Promise<Business> {
    return prisma.business.update({
      where: { id },
      data: { joinCode },
    });
  }

  async list(params: {
    status?: BusinessStatus;
    page: number;
    limit: number;
  }) {
    const where = params.status ? { status: params.status } : {};
    const skip = (params.page - 1) * params.limit;

    const [items, total] = await Promise.all([
      prisma.business.findMany({
        where,
        include: {
          _count: {
            select: { users: true, incidentReports: true },
          },
          incidentReports: {
            select: {
              reason: true,
              status: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: params.limit,
      }),
      prisma.business.count({ where }),
    ]);

    return { items, total };
  }

  async updateDetails(
    id: string,
    data: { name?: string; brnOrUrl?: string; contactPhone?: string; dailyLookupLimit?: number }
  ): Promise<Business> {
    return prisma.business.update({
      where: { id },
      data,
    });
  }

  async updateStatus(
    id: string,
    status: BusinessStatus,
    dailyLookupLimit?: number
  ): Promise<Business> {
    return prisma.business.update({
      where: { id },
      data: {
        status,
        ...(dailyLookupLimit !== undefined ? { dailyLookupLimit } : {}),
      },
    });
  }
}

export const businessRepository = new BusinessRepository();
