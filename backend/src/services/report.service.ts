import { RejectionReason, ReportStatus } from "@prisma/client";
import { AppError } from "../middlewares/errorHandler";
import { customerProfileRepository } from "../repositories/customerProfile.repository";
import { incidentReportRepository } from "../repositories/incidentReport.repository";
import { AuthenticatedUser } from "../types/express";
import { hashPhoneNumber } from "../utils/hash";
import { normalizePhoneToE164 } from "../utils/phone";

export interface CreateIncidentReportInput {
  customerPhone: string;
  customerName?: string;
  deliveryCity: string;
  courierName: string;
  trackingNumber: string;
  orderValue: number;
  reason: RejectionReason;
  proofImageUrl: string;
}

export class ReportService {
  async createIncidentReport(user: AuthenticatedUser, input: CreateIncidentReportInput) {
    if (!user.businessId || !user.business) {
      throw new AppError(403, "BUSINESS_REQUIRED", "Verified business is required");
    }

    const normalizedPhone = normalizePhoneToE164(input.customerPhone);
    const phoneHash = hashPhoneNumber(normalizedPhone);

    const customerProfile = await customerProfileRepository.upsertByPhoneHash(
      phoneHash,
      input.deliveryCity.trim()
    );

    const report = await incidentReportRepository.create({
      businessId: user.businessId,
      submittedByUserId: user.id,
      customerProfileId: customerProfile.id,
      customerName: input.customerName?.trim() || null,
      deliveryCity: input.deliveryCity.trim(),
      courierName: input.courierName.trim(),
      trackingNumber: input.trackingNumber.trim().toUpperCase(),
      orderValue: input.orderValue,
      reason: input.reason,
      proofImageUrl: input.proofImageUrl.trim(),
    });

    return {
      id: report.id,
      deliveryCity: report.deliveryCity,
      courierName: report.courierName,
      trackingNumber: report.trackingNumber,
      orderValue: Number(report.orderValue),
      reason: report.reason,
      proofImageUrl: report.proofImageUrl,
      status: report.status,
      createdAt: report.createdAt,
    };
  }

  async listBusinessReports(
    businessId: string,
    query: { status?: ReportStatus; page: number; limit: number }
  ) {
    const { items, total } = await incidentReportRepository.listByBusinessId({
      businessId,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });

    return {
      items: items.map((r) => ({
        id: r.id,
        deliveryCity: r.deliveryCity,
        courierName: r.courierName,
        trackingNumber: r.trackingNumber,
        orderValue: Number(r.orderValue),
        reason: r.reason,
        proofImageUrl: r.proofImageUrl,
        status: r.status,
        adminNote: r.adminNote,
        createdAt: r.createdAt,
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }
}

export const reportService = new ReportService();
