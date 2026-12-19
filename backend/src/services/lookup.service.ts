import { RejectionReason } from "@prisma/client";
import { AppError } from "../middlewares/errorHandler";
import { auditLogRepository } from "../repositories/auditLog.repository";
import { customerProfileRepository } from "../repositories/customerProfile.repository";
import { AuthenticatedUser } from "../types/express";
import { getUtcDayStart } from "../utils/date";
import { hashPhoneNumber } from "../utils/hash";
import { normalizePhoneToE164 } from "../utils/phone";
import {
  CandidateHistoricalRecord,
  evaluateIdentityAndRisk,
  IdentityRiskEvaluation,
  IncomingOrderInput,
} from "./identityRisk.service";
import { calculateRiskScore, RiskTier } from "./riskScore.service";

export interface MaskedCustomerRiskResponse extends IdentityRiskEvaluation {
  riskTier: RiskTier;
  riskScore: number;
  verifiedReportCount: number;
  distinctBusinessCount: number;
  mostCommonReason: RejectionReason | null;
  lastReportedAt: string | null;
}

function toLegacyRiskTier(tier: IdentityRiskEvaluation["risk_tier"]): RiskTier {
  if (tier === "high") return "HIGH";
  if (tier === "moderate") return "MEDIUM";
  return "LOW";
}

export class LookupService {
  /**
   * Privacy-preserving COD customer risk lookup with identity resolution.
   * Logs AuditLog -> evaluates exact anchors & fuzzy name/address pairs ->
   * returns strictly masked risk metrics and Bad Percentage.
   */
  async lookupCustomerRisk(
    user: AuthenticatedUser,
    inputOrPhone: string | IncomingOrderInput
  ): Promise<MaskedCustomerRiskResponse> {
    if (!user.businessId || !user.business) {
      throw new AppError(403, "BUSINESS_REQUIRED", "Verified business is required");
    }

    const input: IncomingOrderInput =
      typeof inputOrPhone === "string" ? { phone: inputOrPhone } : inputOrPhone;

    const hasSecondaryFields = Boolean(
      input.nic?.trim() ||
        input.email?.trim() ||
        (input.name?.trim() && input.address?.trim())
    );

    const normalizedPhone = input.phone?.trim()
      ? normalizePhoneToE164(input.phone)
      : null;
    const phoneHash = normalizedPhone ? hashPhoneNumber(normalizedPhone) : null;
    const auditAnchor =
      phoneHash ??
      hashPhoneNumber(
        input.nic?.trim() || input.email?.trim() || `${input.name}|${input.address}`
      );

    await auditLogRepository.create({
      businessId: user.businessId,
      userId: user.id,
      searchedPhoneHash: auditAnchor,
    });

    // Fast path: phone-only lookup (preserves existing repository flow)
    if (phoneHash && !hasSecondaryFields) {
      const profile = await customerProfileRepository.findByPhoneHash(phoneHash);
      if (!profile) {
        const emptyEval = evaluateIdentityAndRisk({ phone: normalizedPhone }, []);
        return {
          ...emptyEval,
          riskTier: "LOW",
          riskScore: 0,
          verifiedReportCount: 0,
          distinctBusinessCount: 0,
          mostCommonReason: null,
          lastReportedAt: null,
        };
      }

      const verifiedReports =
        await customerProfileRepository.findVerifiedReportsForCustomer(profile.id, true);
      const refusalReports = verifiedReports.filter((report) => report.reason === "REFUSED_AT_DOORSTEP");
      const computed = calculateRiskScore(refusalReports);
      const candidates: CandidateHistoricalRecord[] = refusalReports.map((r, idx) => ({
        id: `${profile.id}_${idx}`,
        businessId: r.businessId,
        phoneHash: profile.phoneHash,
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt,
        deliveryAttemptAt: r.deliveryAttemptAt,
      }));
      const evaluation = evaluateIdentityAndRisk({ phone: normalizedPhone }, candidates);

      return {
        ...evaluation,
        riskTier: computed.riskTier,
        riskScore: computed.riskScore,
        verifiedReportCount: computed.verifiedReportCount,
        distinctBusinessCount: computed.distinctBusinessCount,
        mostCommonReason: computed.mostCommonReason,
        lastReportedAt: computed.lastReportedAt
          ? computed.lastReportedAt.toISOString()
          : null,
      };
    }

    // Scope lookup candidates to the supplied phone when available.
    const verifiedRecords =
      await customerProfileRepository.findVerifiedReportsWithIdentity(phoneHash, 500, true);

    const refusalRecords = verifiedRecords.filter((report) => report.reason === "REFUSED_AT_DOORSTEP");
    const candidates: CandidateHistoricalRecord[] = refusalRecords.map((r) => ({
      id: r.id,
      businessId: r.businessId,
      phoneHash: r.customerProfile.phoneHash,
      nic: r.customerNic,
      email: r.customerEmail,
      name: r.customerName,
      address: [
        r.addressLine1,
        r.addressApartment,
        r.addressStreet,
        r.deliveryCity,
        r.postalCode,
      ]
        .filter(Boolean)
        .join(" "),
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt,
      deliveryAttemptAt: r.deliveryAttemptAt,
    }));

    const evaluation = evaluateIdentityAndRisk(
      {
        phone: normalizedPhone,
        nic: input.nic,
        email: input.email,
        name: input.name,
        address: input.address,
      },
      candidates
    );

    const mostRecentDate =
      evaluation.metrics.most_recent_return_days_ago !== null
        ? new Date(
            Date.now() - evaluation.metrics.most_recent_return_days_ago * 86400000
          ).toISOString()
        : null;

    return {
      ...evaluation,
      riskTier: toLegacyRiskTier(evaluation.risk_tier),
      riskScore: evaluation.bad_percentage,
      verifiedReportCount: evaluation.metrics.total_reported_returns,
      distinctBusinessCount: evaluation.metrics.unique_reporting_stores,
      mostCommonReason: null,
      lastReportedAt: mostRecentDate,
    };
  }

  async getQuotaAndHistory(businessId: string, dailyLimit: number) {
    const dayStart = getUtcDayStart();
    const [usedToday, recentLookups] = await Promise.all([
      auditLogRepository.countLookupsSince(businessId, dayStart),
      auditLogRepository.listByBusinessId(businessId, 20),
    ]);

    return {
      quota: {
        limit: dailyLimit,
        usedToday,
        remaining: Math.max(0, dailyLimit - usedToday),
      },
      recentLookups: recentLookups.map((log) => ({
        id: log.id,
        searchedPhoneHashPrefix: `${log.searchedPhoneHash.slice(0, 12)}...`,
        createdAt: log.createdAt,
      })),
    };
  }
}

export const lookupService = new LookupService();
