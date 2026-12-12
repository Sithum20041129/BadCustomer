import { BusinessStatus, RejectionReason, ReportStatus, UserRole } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { auditLogRepository } from "../src/repositories/auditLog.repository";
import { customerProfileRepository } from "../src/repositories/customerProfile.repository";
import { incidentReportRepository } from "../src/repositories/incidentReport.repository";
import { adminService } from "../src/services/admin.service";
import { lookupService } from "../src/services/lookup.service";
import { reportService } from "../src/services/report.service";
import { AuthenticatedUser } from "../src/types/express";

interface InMemoryProfile {
  id: string;
  phoneHash: string;
  lastKnownCity: string | null;
  riskScore: number;
  verifiedReportCount: number;
  distinctBusinessCount: number;
  lastReportedAt: Date | null;
  updatedAt: Date;
}

interface InMemoryReport {
  id: string;
  businessId: string;
  submittedByUserId: string;
  customerProfileId: string;
  customerName: string | null;
  customerNic: string | null;
  customerEmail: string | null;
  addressLine1: string | null;
  addressApartment: string | null;
  addressStreet: string | null;
  deliveryCity: string;
  postalCode: string | null;
  reason: RejectionReason;
  status: ReportStatus;
  adminNote: string | null;
  createdAt: Date;
}

describe("End-to-end: Add customer report -> Verify -> Lookup customer", () => {
  const merchantUser: AuthenticatedUser = {
    id: "usr_owner_1",
    clerkUserId: "clerk_owner_1",
    email: "owner@colombothreads.lk",
    name: "Shop Owner",
    role: UserRole.BUSINESS_OWNER,
    businessId: "biz_colombo",
    createdAt: new Date(),
    business: {
      id: "biz_colombo",
      name: "Colombo Threads",
      brnOrUrl: "BRN-1001",
      contactPhone: "+94770000001",
      status: BusinessStatus.VERIFIED,
      dailyLookupLimit: 100,
      createdAt: new Date(),
    },
  };

  let profiles: InMemoryProfile[] = [];
  let reports: InMemoryReport[] = [];

  beforeEach(() => {
    vi.restoreAllMocks();
    profiles = [];
    reports = [];

    vi.spyOn(auditLogRepository, "create").mockResolvedValue({
      id: "aud_1",
      businessId: "biz_colombo",
      userId: "usr_owner_1",
      searchedPhoneHash: "hash",
      createdAt: new Date(),
    });

    vi.spyOn(customerProfileRepository, "upsertByPhoneHash").mockImplementation(
      async (phoneHash, lastKnownCity) => {
        let profile = profiles.find((p) => p.phoneHash === phoneHash);
        if (!profile) {
          profile = {
            id: `cp_${profiles.length + 1}`,
            phoneHash,
            lastKnownCity: lastKnownCity ?? null,
            riskScore: 0,
            verifiedReportCount: 0,
            distinctBusinessCount: 0,
            lastReportedAt: null,
            updatedAt: new Date(),
          };
          profiles.push(profile);
        } else if (lastKnownCity) {
          profile.lastKnownCity = lastKnownCity;
        }
        return profile;
      }
    );

    vi.spyOn(customerProfileRepository, "findByPhoneHash").mockImplementation(
      async (phoneHash) => profiles.find((p) => p.phoneHash === phoneHash) ?? null
    );

    vi.spyOn(
      customerProfileRepository,
      "findVerifiedReportsForCustomer"
    ).mockImplementation(async (customerProfileId) =>
      reports
        .filter(
          (r) =>
            r.customerProfileId === customerProfileId &&
            r.status === ReportStatus.VERIFIED
        )
        .map((r) => ({
          businessId: r.businessId,
          reason: r.reason,
          status: r.status,
          createdAt: r.createdAt,
        }))
    );

    vi.spyOn(
      customerProfileRepository,
      "findVerifiedReportsWithIdentity"
    ).mockImplementation(async () =>
      reports
        .filter((r) => r.status === ReportStatus.VERIFIED)
        .map((r) => ({
          ...r,
          customerProfile: {
            phoneHash:
              profiles.find((p) => p.id === r.customerProfileId)?.phoneHash ?? "",
          },
        })) as unknown as ReturnType<
        typeof customerProfileRepository.findVerifiedReportsWithIdentity
      > extends Promise<infer T>
        ? T
        : never
    );

    vi.spyOn(customerProfileRepository, "updateRiskMetrics").mockImplementation(
      async (customerProfileId, metrics) => {
        const profile = profiles.find((p) => p.id === customerProfileId)!;
        profile.riskScore = metrics.riskScore;
        profile.verifiedReportCount = metrics.verifiedReportCount;
        profile.distinctBusinessCount = metrics.distinctBusinessCount;
        profile.lastReportedAt = metrics.lastReportedAt;
        return profile;
      }
    );

    vi.spyOn(incidentReportRepository, "create").mockImplementation(async (data) => {
      const created: InMemoryReport = {
        id: `rep_${reports.length + 1}`,
        businessId: data.businessId,
        submittedByUserId: data.submittedByUserId,
        customerProfileId: data.customerProfileId,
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
        adminNote: null,
        createdAt: new Date(),
      };
      reports.push(created);
      return created as unknown as Awaited<
        ReturnType<typeof incidentReportRepository.create>
      >;
    });

    vi.spyOn(incidentReportRepository, "findById").mockImplementation(async (id) => {
      const report = reports.find((r) => r.id === id);
      if (!report) return null;
      const profile = profiles.find((p) => p.id === report.customerProfileId)!;
      return {
        ...report,
        business: {
          id: report.businessId,
          name: "Colombo Threads",
          status: BusinessStatus.VERIFIED,
        },
        submittedByUser: {
          id: report.submittedByUserId,
          email: "owner@colombothreads.lk",
          name: "Shop Owner",
        },
        customerProfile: profile,
      } as unknown as Awaited<ReturnType<typeof incidentReportRepository.findById>>;
    });

    vi.spyOn(incidentReportRepository, "updateStatus").mockImplementation(
      async (id, data) => {
        const report = reports.find((r) => r.id === id)!;
        report.status = data.status;
        if (data.adminNote !== undefined) {
          report.adminNote = data.adminNote;
        }
        const profile = profiles.find((p) => p.id === report.customerProfileId)!;
        return {
          ...report,
          business: { id: report.businessId, name: "Colombo Threads" },
          customerProfile: profile,
        } as unknown as Awaited<ReturnType<typeof incidentReportRepository.updateStatus>>;
      }
    );
  });

  it("adds a refused COD customer, verifies it, and resolves via phone, NIC, email, and fuzzy name+address", async () => {
    // 1. Add a refused COD customer report
    const created = await reportService.createIncidentReport(merchantUser, {
      customerName: "Kamal Perera",
      customerPhone: "077 123 4567",
      customerNic: "951234567v",
      customerEmail: "k.perera+cod@googlemail.com",
      addressLine1: "No. 42",
      addressApartment: "Apt 3B",
      addressStreet: "Galle Rd",
      deliveryCity: "Dehiwala",
      postalCode: "10350",
      reason: RejectionReason.REFUSED_AT_DOORSTEP,
    });

    expect(created.status).toBe(ReportStatus.PENDING);

    // Pending reports must NOT affect lookup score yet
    const beforeVerify = await lookupService.lookupCustomerRisk(merchantUser, {
      phone: "0771234567",
    });
    expect(beforeVerify.match_found).toBe(false);
    expect(beforeVerify.bad_percentage).toBe(0);

    // 2. Admin verifies the report
    await adminService.updateReportStatus(created.id, {
      status: ReportStatus.VERIFIED,
      adminNote: "Confirmed",
    });

    // 3a. Lookup by required phone number only
    const byPhone = await lookupService.lookupCustomerRisk(merchantUser, {
      phone: "077-123-4567",
    });
    expect(byPhone.match_found).toBe(true);
    expect(byPhone.match_type).toBe("exact_anchor");
    expect(byPhone.matched_on).toEqual(["phone"]);
    expect(byPhone.identity_match_confidence).toBe(100);
    expect(byPhone.bad_percentage).toBe(25);
    expect(byPhone.metrics.total_reported_returns).toBe(1);

    // 3b. Lookup with a DIFFERENT phone, but matching 12-digit NIC
    const byNic = await lookupService.lookupCustomerRisk(merchantUser, {
      phone: "071 999 8888",
      nic: "199512304567",
    });
    expect(byNic.match_found).toBe(true);
    expect(byNic.match_type).toBe("exact_anchor");
    expect(byNic.matched_on).toEqual(["nic"]);
    expect(byNic.identity_match_confidence).toBe(100);
    expect(byNic.bad_percentage).toBe(25);

    // 3c. Lookup with a DIFFERENT phone, but matching normalized Gmail
    const byEmail = await lookupService.lookupCustomerRisk(merchantUser, {
      phone: "071 999 8888",
      email: "kperera@gmail.com",
    });
    expect(byEmail.match_found).toBe(true);
    expect(byEmail.match_type).toBe("exact_anchor");
    expect(byEmail.matched_on).toEqual(["email"]);
    expect(byEmail.bad_percentage).toBe(25);

    // 3d. Lookup with a DIFFERENT phone, fuzzy Name + Address
    const byFuzzy = await lookupService.lookupCustomerRisk(merchantUser, {
      phone: "071 999 8888",
      name: "Kamal Perera",
      address: "Number 42 Apartment 3B Galle Road Dehiwala 10350",
    });
    expect(byFuzzy.match_found).toBe(true);
    expect(byFuzzy.match_type).toBe("fuzzy_pair");
    expect(byFuzzy.matched_on).toEqual(["name_and_address"]);
    expect(byFuzzy.identity_match_confidence).toBeGreaterThanOrEqual(70);
    expect(byFuzzy.identity_match_confidence).toBeLessThanOrEqual(95);
    expect(byFuzzy.bad_percentage).toBeGreaterThan(0);

    // 3e. Shared apartment guardrail: same address, different person -> NO match
    const differentPersonSameApt = await lookupService.lookupCustomerRisk(merchantUser, {
      phone: "071 999 8888",
      name: "Saman Silva",
      address: "Number 42 Apartment 3B Galle Road Dehiwala 10350",
    });
    expect(differentPersonSameApt.match_found).toBe(false);
    expect(differentPersonSameApt.bad_percentage).toBe(0);
  });
});
