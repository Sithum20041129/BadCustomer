import { RejectionReason } from "@prisma/client";
import { getUtcDayStart } from "../middlewares/lookupQuota.middleware";
import { AppError } from "../middlewares/errorHandler";
import { auditLogRepository } from "../repositories/auditLog.repository";
import { customerProfileRepository } from "../repositories/customerProfile.repository";
import { AuthenticatedUser } from "../types/express";
import { hashPhoneNumber } from "../utils/hash";
import { normalizePhoneToE164 } from "../utils/phone";
import { calculateRiskScore, RiskTier } from "./riskScore.service";

export interface MaskedCustomerRiskResponse {
  riskTier: RiskTier;
  riskScore: number;
  verifiedReportCount: number;
  distinctBusinessCount: number;
  mostCommonReason: RejectionReason | null;
  lastReportedAt: string | null;
}

export class LookupService {
  /**
   * Privacy-preserving COD customer risk lookup.
   * Normalizes and hashes phone -> logs AuditLog -> returns strictly masked risk metrics.
   * Never returns raw phone, customer name, raw address, or reporting business names.
   */
  async lookupCustomerRisk(
    user: AuthenticatedUser,
    rawPhone: string
  ): Promise<MaskedCustomerRiskResponse> {
    if (!user.businessId || !user.business) {
      throw new AppError(403, "BUSINESS_REQUIRED", "Verified business is required");
    }

    const normalizedPhone = normalizePhoneToE164(rawPhone);
    const phoneHash = hashPhoneNumber(normalizedPhone);

    await auditLogRepository.create({
      businessId: user.businessId,
      userId: user.id,
      searchedPhoneHash: phoneHash,
    });

    const profile = await customerProfileRepository.findByPhoneHash(phoneHash);
    if (!profile) {
      return {
        riskTier: "LOW",
        riskScore: 0,
        verifiedReportCount: 0,
        distinctBusinessCount: 0,
        mostCommonReason: null,
        lastReportedAt: null,
      };
    }

    const verifiedReports = await customerProfileRepository.findVerifiedReportsForCustomer(
      profile.id
    );
    const computed = calculateRiskScore(verifiedReports);

    return {
      riskTier: computed.riskTier,
      riskScore: computed.riskScore,
      verifiedReportCount: computed.verifiedReportCount,
      distinctBusinessCount: computed.distinctBusinessCount,
      mostCommonReason: computed.mostCommonReason,
      lastReportedAt: computed.lastReportedAt ? computed.lastReportedAt.toISOString() : null,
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
