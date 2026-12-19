import { IncidentReport, Prisma, RejectionReason, ReportStatus } from "@prisma/client";
import { prisma } from "../config/prisma";

export class IncidentReportRepository {
  async create(data: {
    businessId: string;
    submittedByUserId: string;
    customerProfileId: string;
    shipmentReference?: string;
    deliveryAttemptAt?: Date;
    customerName?: string | null;
    customerNic?: string | null;
    customerEmail?: string | null;
    addressLine1?: string | null;
    addressApartment?: string | null;
    addressStreet?: string | null;
    deliveryCity: string;
    postalCode?: string | null;
    reason: RejectionReason;
  }): Promise<IncidentReport> {
    return prisma.incidentReport.create({
      data: {
        businessId: data.businessId,
        submittedByUserId: data.submittedByUserId,
        customerProfileId: data.customerProfileId,
        shipmentReference: data.shipmentReference,
        deliveryAttemptAt: data.deliveryAttemptAt,
        customerName: data.customerName ?? null,
        customerNic: data.customerNic ?? null,
        customerEmail: data.customerEmail ?? null,
        addressLine1: data.addressLine1 ?? null,
        addressApartment: data.addressApartment ?? null,
        addressStreet: data.addressStreet ?? null,
        deliveryCity: data.deliveryCity,
        postalCode: data.postalCode ?? null,
        reason: data.reason,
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
