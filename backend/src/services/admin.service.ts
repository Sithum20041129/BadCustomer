import crypto from "crypto";
import { BusinessStatus, RejectionReason, ReportStatus } from "@prisma/client";
import { prisma } from "../config/prisma";
import { AppError } from "../middlewares/errorHandler";
import { businessRepository } from "../repositories/business.repository";
import { incidentReportRepository } from "../repositories/incidentReport.repository";
import { reportReasonRepository } from "../repositories/reportReason.repository";
import { riskScoreService } from "./riskScore.service";

export class AdminService {
  async getOverview() {
    const [businessCounts, reportStatusCounts, reportReasonCounts] = await Promise.all([
      prisma.business.groupBy({
        by: ["status"],
        _count: { id: true },
      }),
      prisma.incidentReport.groupBy({
        by: ["status"],
        _count: { id: true },
      }),
      prisma.incidentReport.groupBy({
        by: ["reason"],
        _count: { id: true },
      }),
    ]);

    const businessesByStatus: Record<string, number> = {
      PENDING: 0,
      VERIFIED: 0,
      SUSPENDED: 0,
    };
    for (const row of businessCounts) {
      businessesByStatus[row.status] = row._count.id;
    }

    const reportsByStatus: Record<string, number> = {
      PENDING: 0,
      VERIFIED: 0,
      REJECTED: 0,
      RESOLVED: 0,
    };
    for (const row of reportStatusCounts) {
      reportsByStatus[row.status] = row._count.id;
    }

    const reportsByReason: Record<string, number> = {
      REFUSED_AT_DOORSTEP: 0,
      UNREACHABLE_FAKE_NUMBER: 0,
      REPEATEDLY_RESCHEDULED: 0,
      ABUSIVE_BEHAVIOR: 0,
    };
    for (const row of reportReasonCounts) {
      reportsByReason[row.reason] = row._count.id;
    }

    const totalBusinesses =
      businessesByStatus.PENDING + businessesByStatus.VERIFIED + businessesByStatus.SUSPENDED;
    const totalReports =
      reportsByStatus.PENDING +
      reportsByStatus.VERIFIED +
      reportsByStatus.REJECTED +
      reportsByStatus.RESOLVED;

    return {
      totalBusinesses,
      businessesByStatus,
      totalReports,
      reportsByStatus,
      reportsByReason,
    };
  }

  async listBusinesses(query: {
    status?: BusinessStatus;
    page: number;
    limit: number;
  }) {
    const { items, total } = await businessRepository.list(query);

    const enrichedItems = items.map((biz) => {
      const byReason: Record<RejectionReason, number> = {
        REFUSED_AT_DOORSTEP: 0,
        UNREACHABLE_FAKE_NUMBER: 0,
        REPEATEDLY_RESCHEDULED: 0,
        ABUSIVE_BEHAVIOR: 0,
      };
      const byStatus: Record<ReportStatus, number> = {
        PENDING: 0,
        VERIFIED: 0,
        REJECTED: 0,
        RESOLVED: 0,
      };

      for (const report of biz.incidentReports) {
        byReason[report.reason] += 1;
        byStatus[report.status] += 1;
      }

      return {
        id: biz.id,
        name: biz.name,
        brnOrUrl: biz.brnOrUrl,
        contactPhone: biz.contactPhone,
        status: biz.status,
        dailyLookupLimit: biz.dailyLookupLimit,
        createdAt: biz.createdAt,
        _count: biz._count,
        reportBreakdown: {
          byReason,
          byStatus,
        },
      };
    });

    return {
      items: enrichedItems,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async updateBusinessStatus(
    businessId: string,
    status: BusinessStatus,
    dailyLookupLimit?: number
  ) {
    const existing = await businessRepository.findById(businessId);
    if (!existing) {
      throw new AppError(404, "BUSINESS_NOT_FOUND", "Business not found");
    }

    return businessRepository.updateStatus(businessId, status, dailyLookupLimit);
  }

  async listReports(query: {
    status?: ReportStatus;
    page: number;
    limit: number;
  }) {
    const { items, total } = await incidentReportRepository.listForAdmin(query);
    return {
      items: items.map((r) => ({
        id: r.id,
        business: r.business,
        submittedByUser: r.submittedByUser,
        customerProfile: r.customerProfile,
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

  async updateReportStatus(
    reportId: string,
    input: { status: ReportStatus; adminNote?: string }
  ) {
    const existing = await incidentReportRepository.findById(reportId);
    if (!existing) {
      throw new AppError(404, "REPORT_NOT_FOUND", "Incident report not found");
    }

    const adminNote = input.adminNote?.trim() || existing.adminNote;
    if (input.status === ReportStatus.VERIFIED && existing.shipmentReference && !adminNote) {
      throw new AppError(400, "VERIFICATION_NOTE_REQUIRED", "Record the evidence you reviewed before verifying this report.");
    }

    const updatedReport = await incidentReportRepository.updateStatus(reportId, {
      status: input.status,
      adminNote,
    });

    let riskCalculation = null;
    if (
      input.status === ReportStatus.VERIFIED ||
      input.status === ReportStatus.RESOLVED ||
      existing.status === ReportStatus.VERIFIED
    ) {
      const recalculated = await riskScoreService.recalculateForCustomer(
        updatedReport.customerProfileId
      );
      riskCalculation = recalculated.calculation;
    }

    return {
      report: {
        id: updatedReport.id,
        business: updatedReport.business,
        customerName: updatedReport.customerName,
        customerNic: updatedReport.customerNic,
        customerEmail: updatedReport.customerEmail,
        addressLine1: updatedReport.addressLine1,
        addressApartment: updatedReport.addressApartment,
        addressStreet: updatedReport.addressStreet,
        deliveryCity: updatedReport.deliveryCity,
        postalCode: updatedReport.postalCode,
        reason: updatedReport.reason,
        status: updatedReport.status,
        adminNote: updatedReport.adminNote,
        createdAt: updatedReport.createdAt,
      },
      recalculatedRisk: riskCalculation,
    };
  }

  async listReportReasons() {
    return reportReasonRepository.listAll();
  }

  async createReportReason(input: {
    label: string;
    description?: string;
    weight: number;
  }) {
    const code = input.label
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 48);

    if (!code) {
      throw new AppError(400, "INVALID_LABEL", "Provide a valid reason label");
    }

    return reportReasonRepository.create({
      id: `rsn_${crypto.randomUUID().slice(0, 12)}`,
      code,
      label: input.label.trim(),
      description: input.description?.trim() || null,
      weight: input.weight,
    });
  }

  async updateReportReason(
    id: string,
    input: { label?: string; description?: string; weight?: number; isActive?: boolean }
  ) {
    const existing = await reportReasonRepository.findById(id);
    if (!existing) {
      throw new AppError(404, "REASON_NOT_FOUND", "Report reason not found");
    }
    return reportReasonRepository.update(id, input);
  }

  async deleteReportReason(id: string) {
    const existing = await reportReasonRepository.findById(id);
    if (!existing) {
      throw new AppError(404, "REASON_NOT_FOUND", "Report reason not found");
    }
    if (existing.isSystem) {
      throw new AppError(
        400,
        "CANNOT_DELETE_SYSTEM_REASON",
        "Built-in system reasons cannot be deleted; you can disable them instead."
      );
    }
    await reportReasonRepository.delete(id);
    return { deleted: true, id };
  }
}

export const adminService = new AdminService();
