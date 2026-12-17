import { CustomerProfile, IncidentReport, ReportStatus } from "@prisma/client";
import { prisma } from "../config/prisma";

export type RiskCalculationReportRecord = Pick<
  IncidentReport,
  "businessId" | "reason" | "status" | "createdAt"
>;

export class CustomerProfileRepository {
  async findByPhoneHash(phoneHash: string): Promise<CustomerProfile | null> {
    return prisma.customerProfile.findUnique({
      where: { phoneHash },
    });
  }

  async findById(id: string): Promise<CustomerProfile | null> {
    return prisma.customerProfile.findUnique({
      where: { id },
    });
  }

  async upsertByPhoneHash(phoneHash: string, lastKnownCity?: string): Promise<CustomerProfile> {
    const existing = await prisma.customerProfile.findUnique({
      where: { phoneHash },
    });

    if (existing) {
      if (lastKnownCity) {
        return prisma.customerProfile.update({
          where: { id: existing.id },
          data: { lastKnownCity },
        });
      }
      return existing;
    }

    try {
      return await prisma.customerProfile.create({
        data: {
          phoneHash,
          lastKnownCity: lastKnownCity ?? null,
        },
      });
    } catch (err) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: string }).code === "P2002"
      ) {
        const raced = await prisma.customerProfile.findUnique({ where: { phoneHash } });
        if (raced) return raced;
      }
      throw err;
    }
  }

  async findVerifiedReportsForCustomer(
    customerProfileId: string
  ): Promise<RiskCalculationReportRecord[]> {
    return prisma.incidentReport.findMany({
      where: {
        customerProfileId,
        status: ReportStatus.VERIFIED,
      },
      select: {
        businessId: true,
        reason: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async findVerifiedReportsWithIdentity(limit: number = 500) {
    return prisma.incidentReport.findMany({
      where: {
        status: ReportStatus.VERIFIED,
      },
      select: {
        id: true,
        businessId: true,
        customerName: true,
        customerNic: true,
        customerEmail: true,
        addressLine1: true,
        addressApartment: true,
        addressStreet: true,
        deliveryCity: true,
        postalCode: true,
        reason: true,
        status: true,
        createdAt: true,
        customerProfile: {
          select: {
            phoneHash: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  async updateRiskMetrics(
    customerProfileId: string,
    metrics: {
      riskScore: number;
      verifiedReportCount: number;
      distinctBusinessCount: number;
      lastReportedAt: Date | null;
    }
  ): Promise<CustomerProfile> {
    return prisma.customerProfile.update({
      where: { id: customerProfileId },
      data: {
        riskScore: metrics.riskScore,
        verifiedReportCount: metrics.verifiedReportCount,
        distinctBusinessCount: metrics.distinctBusinessCount,
        lastReportedAt: metrics.lastReportedAt,
      },
    });
  }
}

export const customerProfileRepository = new CustomerProfileRepository();
