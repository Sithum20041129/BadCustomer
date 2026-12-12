import { BusinessStatus, RejectionReason, ReportStatus, UserRole } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { auditLogRepository } from "../src/repositories/auditLog.repository";
import { customerProfileRepository } from "../src/repositories/customerProfile.repository";
import { incidentReportRepository } from "../src/repositories/incidentReport.repository";
import { adminService } from "../src/services/admin.service";
import { lookupService } from "../src/services/lookup.service";
import { riskScoreService } from "../src/services/riskScore.service";
import { AuthenticatedUser } from "../src/types/express";

const mockUser: AuthenticatedUser = {
  id: "usr_1",
  clerkUserId: "clerk_1",
  email: "owner@store.lk",
  name: "Owner",
  role: UserRole.BUSINESS_OWNER,
  businessId: "biz_1",
  createdAt: new Date(),
  business: {
    id: "biz_1",
    name: "Store One",
    brnOrUrl: "PV001",
    contactPhone: "+94771112222",
    joinCode: "COD-TEST01",
    status: BusinessStatus.VERIFIED,
    dailyLookupLimit: 100,
    createdAt: new Date(),
  },
};

describe("LookupService privacy & masking", () => {
  it("logs AuditLog and returns strictly masked fields without PII", async () => {
    const auditSpy = vi.spyOn(auditLogRepository, "create").mockResolvedValueOnce({
      id: "log_1",
      businessId: "biz_1",
      userId: "usr_1",
      searchedPhoneHash: "hash",
      createdAt: new Date(),
    });

    vi.spyOn(customerProfileRepository, "findByPhoneHash").mockResolvedValueOnce({
      id: "cp_1",
      phoneHash: "hash",
      lastKnownCity: "Colombo",
      riskScore: 65,
      verifiedReportCount: 2,
      distinctBusinessCount: 2,
      lastReportedAt: new Date("2026-12-01T00:00:00.000Z"),
      updatedAt: new Date(),
    });

    vi.spyOn(customerProfileRepository, "findVerifiedReportsForCustomer").mockResolvedValueOnce([
      {
        businessId: "biz_1",
        reason: RejectionReason.REFUSED_AT_DOORSTEP,
        status: ReportStatus.VERIFIED,
        createdAt: new Date(),
      },
      {
        businessId: "biz_2",
        reason: RejectionReason.REFUSED_AT_DOORSTEP,
        status: ReportStatus.VERIFIED,
        createdAt: new Date(),
      },
    ]);

    const result = await lookupService.lookupCustomerRisk(mockUser, "077-123-4567");

    expect(auditSpy).toHaveBeenCalledTimes(1);
    expect(Object.keys(result).sort()).toEqual([
      "bad_percentage",
      "distinctBusinessCount",
      "identity_match_confidence",
      "lastReportedAt",
      "match_found",
      "match_type",
      "matched_on",
      "metrics",
      "mostCommonReason",
      "reasoning",
      "riskScore",
      "riskTier",
      "risk_tier",
      "verifiedReportCount",
    ]);
    expect(result.riskScore).toBe(65);
    expect(result.riskTier).toBe("HIGH");
    expect(result.mostCommonReason).toBe("REFUSED_AT_DOORSTEP");
  });
});

describe("AdminService moderation & risk recalculation", () => {
  it("triggers riskScoreService.recalculateForCustomer when marking report VERIFIED", async () => {
    vi.spyOn(incidentReportRepository, "findById").mockResolvedValueOnce({
      id: "rep_1",
      businessId: "biz_1",
      submittedByUserId: "usr_1",
      customerProfileId: "cp_1",
      customerName: "Hidden Name",
      customerNic: null,
      customerEmail: null,
      addressLine1: "No. 42",
      addressApartment: null,
      addressStreet: "Galle Road",
      deliveryCity: "Colombo",
      postalCode: "00300",
      reason: RejectionReason.REFUSED_AT_DOORSTEP,
      status: ReportStatus.PENDING,
      adminNote: null,
      createdAt: new Date(),
      business: { id: "biz_1", name: "Store One", status: BusinessStatus.VERIFIED },
      submittedByUser: { id: "usr_1", email: "owner@store.lk", name: "Owner" },
      customerProfile: {
        id: "cp_1",
        phoneHash: "hash",
        lastKnownCity: "Colombo",
        riskScore: 0,
        verifiedReportCount: 0,
        distinctBusinessCount: 0,
        lastReportedAt: null,
        updatedAt: new Date(),
      },
    });

    vi.spyOn(incidentReportRepository, "updateStatus").mockResolvedValueOnce({
      id: "rep_1",
      businessId: "biz_1",
      submittedByUserId: "usr_1",
      customerProfileId: "cp_1",
      customerName: "Hidden Name",
      customerNic: null,
      customerEmail: null,
      addressLine1: "No. 42",
      addressApartment: null,
      addressStreet: "Galle Road",
      deliveryCity: "Colombo",
      postalCode: "00300",
      reason: RejectionReason.REFUSED_AT_DOORSTEP,
      status: ReportStatus.VERIFIED,
      adminNote: "Proof verified",
      createdAt: new Date(),
      business: { id: "biz_1", name: "Store One" },
      customerProfile: {
        id: "cp_1",
        phoneHash: "hash",
        lastKnownCity: "Colombo",
        riskScore: 0,
        verifiedReportCount: 0,
        distinctBusinessCount: 0,
        lastReportedAt: null,
        updatedAt: new Date(),
      },
    });

    const recalcSpy = vi
      .spyOn(riskScoreService, "recalculateForCustomer")
      .mockResolvedValueOnce({
        profile: {
          id: "cp_1",
          phoneHash: "hash",
          lastKnownCity: "Colombo",
          riskScore: 25,
          verifiedReportCount: 1,
          distinctBusinessCount: 1,
          lastReportedAt: new Date(),
          updatedAt: new Date(),
        },
        calculation: {
          riskScore: 25,
          riskTier: "LOW",
          verifiedReportCount: 1,
          distinctBusinessCount: 1,
          mostCommonReason: RejectionReason.REFUSED_AT_DOORSTEP,
          lastReportedAt: new Date(),
        },
      });

    const response = await adminService.updateReportStatus("rep_1", {
      status: ReportStatus.VERIFIED,
      adminNote: "Proof verified",
    });

    expect(recalcSpy).toHaveBeenCalledWith("cp_1");
    expect(response.report.status).toBe(ReportStatus.VERIFIED);
    expect(response.recalculatedRisk?.riskScore).toBe(25);
  });
});
