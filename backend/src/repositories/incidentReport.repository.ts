import { IncidentReport, Prisma, RejectionReason, ReportStatus } from "@prisma/client";
import { prisma } from "../config/prisma";

export class IncidentReportRepository {
  async create(data: {
    businessId: string;
    submittedByUserId: string;
    customerProfileId: string;
    customerName?: string | null;
    deliveryCity: string;
    courierName: string;
    trackingNumber: string;
    orderValue: number;
    reason: RejectionReason;
    proofImageUrl: string;
  }): Promise<IncidentReport> {
    return prisma.incidentReport.create({
      data: {
        businessId: data.businessId,
        submittedByUserId: data.submittedByUserId,
        customerProfileId: data.customerProfileId,
        customerName: data.customerName ?? null,
        deliveryCity: data.deliveryCity,
        courierName: data.courierName,
        trackingNumber: data.trackingNumber,
        orderValue: new Prisma.Decimal(data.orderValue),
        reason: data.reason,
        proofImageUrl: data.proofImageUrl,
        status: ReportStatus.PENDING,
      },
    });
  }

  async findById(id: string) {
    return prisma.incidentReport.findUnique({
      where: { id },
      include: {
        business: { select: { id: true, name: true, status: true } },
        submittedByUser: { select: { id: true, email: true, name: true } },
        customerProfile: true,
      },
    });
  }

  async listByBusinessId(params: {
    businessId: string;
    status?: ReportStatus;
    page: number;
    limit: number;
  }) {
    const where: Prisma.IncidentReportWhereInput = {
      businessId: params.businessId,
      ...(params.status ? { status: params.status } : {}),
    };
    const skip = (params.page - 1) * params.limit;

    const [items, total] = await Promise.all([
      prisma.incidentReport.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: params.limit,
      }),
      prisma.incidentReport.count({ where }),
    ]);

    return { items, total };
  }

  async listForAdmin(params: {
    status?: ReportStatus;
    page: number;
    limit: number;
  }) {
    const where: Prisma.IncidentReportWhereInput = params.status
      ? { status: params.status }
      : {};
    const skip = (params.page - 1) * params.limit;

    const [items, total] = await Promise.all([
      prisma.incidentReport.findMany({
        where,
        include: {
          business: { select: { id: true, name: true, status: true } },
          submittedByUser: { select: { id: true, email: true, name: true } },
          customerProfile: {
            select: {
              id: true,
              phoneHash: true,
              lastKnownCity: true,
              riskScore: true,
              verifiedReportCount: true,
              distinctBusinessCount: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: params.limit,
      }),
      prisma.incidentReport.count({ where }),
    ]);

    return { items, total };
  }

  async updateStatus(
    id: string,
    data: { status: ReportStatus; adminNote?: string | null }
  ) {
    return prisma.incidentReport.update({
      where: { id },
      data: {
        status: data.status,
        ...(data.adminNote !== undefined ? { adminNote: data.adminNote } : {}),
      },
      include: {
        business: { select: { id: true, name: true } },
        customerProfile: true,
      },
    });
  }
}

export const incidentReportRepository = new IncidentReportRepository();
