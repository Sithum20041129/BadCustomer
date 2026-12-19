import { CustomerProfile, IncidentReport, ReportStatus } from "@prisma/client";
import { prisma } from "../config/prisma";

export type RiskCalculationReportRecord = Pick<
  IncidentReport,
  "businessId" | "reason" | "status" | "createdAt"
> & Partial<Pick<IncidentReport, "deliveryAttemptAt">>;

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
    return prisma.customerProfile.upsert({
      where: { phoneHash },
      create: {
        phoneHash,
        lastKnownCity: lastKnownCity ?? null,
      },
      update: {
        ...(lastKnownCity ? { lastKnownCity } : {}),
      },
    });
  }

  async findVerifiedReportsForCustomer(
    customerProfileId: string,
    includePending = false
  ): Promise<RiskCalculationReportRecord[]> {
    return prisma.incidentReport.findMany({
      where: {
        customerProfileId,
        status: includePending
          ? { in: [ReportStatus.VERIFIED, ReportStatus.PENDING] }
          : ReportStatus.VERIFIED,
      },
      select: {
        businessId: true,
        reason: true,
        status: true,
        createdAt: true,
        deliveryAttemptAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async findVerifiedReportsWithIdentity(phoneHash?: string | null, limit = 500, includePending = false) {
    return prisma.incidentReport.findMany({
      where: {
        status: includePending
          ? { in: [ReportStatus.VERIFIED, ReportStatus.PENDING] }
          : ReportStatus.VERIFIED,
        ...(phoneHash ? { customerProfile: { phoneHash } } : {}),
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
        deliveryAttemptAt: true,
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
