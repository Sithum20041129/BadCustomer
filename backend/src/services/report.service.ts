import { RejectionReason, ReportStatus } from "@prisma/client";
import { AppError } from "../middlewares/errorHandler";
import { customerProfileRepository } from "../repositories/customerProfile.repository";
import { incidentReportRepository } from "../repositories/incidentReport.repository";
import { AuthenticatedUser } from "../types/express";
import { normalizeEmail, normalizeNic } from "../utils/normalize";
import { hashPhoneNumber } from "../utils/hash";
import { normalizePhoneToE164 } from "../utils/phone";

export interface CreateIncidentReportInput {
  shipmentReference?: string;
  deliveryAttemptAt?: string;
  customerPhone: string;
  customerName: string;
  customerNic?: string;
  customerEmail?: string;
  addressLine1: string;
  addressApartment?: string;
  addressStreet: string;
  deliveryCity: string;
  postalCode: string;
  reason: RejectionReason;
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
      shipmentReference: input.shipmentReference?.trim().toUpperCase(),
      deliveryAttemptAt: input.deliveryAttemptAt ? new Date(input.deliveryAttemptAt) : undefined,
      customerName: input.customerName.trim(),
      customerNic: input.customerNic?.trim() ? normalizeNic(input.customerNic) : null,
      customerEmail: input.customerEmail?.trim() ? normalizeEmail(input.customerEmail) : null,
      addressLine1: input.addressLine1.trim(),
      addressApartment: input.addressApartment?.trim() || null,
      addressStreet: input.addressStreet.trim(),
      deliveryCity: input.deliveryCity.trim(),
      postalCode: input.postalCode.trim(),
      reason: input.reason,
    });

    return {
      id: report.id,
      shipmentReference: report.shipmentReference,
      deliveryAttemptAt: report.deliveryAttemptAt,
      customerName: report.customerName,
      customerNic: report.customerNic,
      customerEmail: report.customerEmail,
      addressLine1: report.addressLine1,
      addressApartment: report.addressApartment,
      addressStreet: report.addressStreet,
      deliveryCity: report.deliveryCity,
      postalCode: report.postalCode,
      reason: report.reason,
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
        shipmentReference: r.shipmentReference,
        deliveryAttemptAt: r.deliveryAttemptAt,
        customerName: r.customerName,
        customerNic: r.customerNic,
        customerEmail: r.customerEmail,
        addressLine1: r.addressLine1,
        addressApartment: r.addressApartment,
        addressStreet: r.addressStreet,
        deliveryCity: r.deliveryCity,
        postalCode: r.postalCode,
        reason: r.reason,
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
