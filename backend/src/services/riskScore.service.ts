import { CustomerProfile, RejectionReason, ReportStatus } from "@prisma/client";
import {
  customerProfileRepository,
  CustomerProfileRepository,
} from "../repositories/customerProfile.repository";

export type RiskTier = "LOW" | "MEDIUM" | "HIGH";

export const REASON_BASE_WEIGHTS: Record<RejectionReason, number> = {
  REFUSED_AT_DOORSTEP: 25,
  UNREACHABLE_FAKE_NUMBER: 20,
  REPEATEDLY_RESCHEDULED: 10,
  ABUSIVE_BEHAVIOR: 30,
};

export const DISTINCT_BUSINESS_MULTIPLIER = 1.3;
export const MAX_RISK_SCORE = 100;

export interface ScorableReport {
  businessId: string;
  reason: RejectionReason;
  status: ReportStatus;
  createdAt: Date;
  deliveryAttemptAt?: Date | null;
}

export interface RiskScoreCalculationResult {
  riskScore: number;
  riskTier: RiskTier;
  verifiedReportCount: number;
  distinctBusinessCount: number;
  mostCommonReason: RejectionReason | null;
  lastReportedAt: Date | null;
}

function subtractMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  result.setUTCMonth(result.getUTCMonth() - months);
  return result;
}

/**
 * Returns the time-decay multiplier for a report relative to `now`:
 * - Older than 12 months: 20% (0.2)
 * - Older than 6 months: 50% (0.5)
 * - Within last 6 months: 100% (1.0)
 */
export function getTimeDecayFactor(reportDate: Date, now: Date = new Date()): number {
  const twelveMonthsAgo = subtractMonths(now, 12);
  if (reportDate.getTime() < twelveMonthsAgo.getTime()) {
    return 0.2;
  }

  const sixMonthsAgo = subtractMonths(now, 6);
  if (reportDate.getTime() < sixMonthsAgo.getTime()) {
    return 0.5;
  }

  return 1.0;
}

/**
 * Maps a 0-100 risk score to a risk tier:
 * - LOW: 0-25
 * - MEDIUM: 26-60
 * - HIGH: 61-100
 */
export function getRiskTier(riskScore: number): RiskTier {
  if (riskScore <= 25) return "LOW";
  if (riskScore <= 60) return "MEDIUM";
  return "HIGH";
}

/**
 * Pure, deterministic COD risk score calculation engine.
 * Designed to be reused across internal APIs, admin moderation, and future B2B APIs.
 */
export function calculateRiskScore(
  reports: ScorableReport[],
  now: Date = new Date()
): RiskScoreCalculationResult {
  const verifiedReports = reports.filter((report) => report.status === "VERIFIED");

  if (verifiedReports.length === 0) {
    return {
      riskScore: 0,
      riskTier: "LOW",
      verifiedReportCount: 0,
      distinctBusinessCount: 0,
      mostCommonReason: null,
      lastReportedAt: null,
    };
  }

  const distinctBusinesses = new Set<string>();
  const reasonCounts = new Map<RejectionReason, number>();
  let rawWeightedSum = 0;
  let lastReportedAt: Date | null = null;

  for (const report of verifiedReports) {
    distinctBusinesses.add(report.businessId);
    reasonCounts.set(report.reason, (reasonCounts.get(report.reason) ?? 0) + 1);

    const baseWeight = REASON_BASE_WEIGHTS[report.reason];
    const decay = getTimeDecayFactor(report.deliveryAttemptAt ?? report.createdAt, now);
    rawWeightedSum += baseWeight * decay;

    if (!lastReportedAt || report.createdAt.getTime() > lastReportedAt.getTime()) {
      lastReportedAt = report.createdAt;
    }
  }

  const distinctBusinessCount = distinctBusinesses.size;
  const multiplier = distinctBusinessCount >= 2 ? DISTINCT_BUSINESS_MULTIPLIER : 1.0;
  const riskScore = Math.min(MAX_RISK_SCORE, Math.round(rawWeightedSum * multiplier));

  let mostCommonReason: RejectionReason | null = null;
  let highestCount = 0;
  for (const [reason, count] of reasonCounts.entries()) {
    if (
      count > highestCount ||
      (count === highestCount &&
        mostCommonReason !== null &&
        REASON_BASE_WEIGHTS[reason] > REASON_BASE_WEIGHTS[mostCommonReason])
    ) {
      highestCount = count;
      mostCommonReason = reason;
    }
  }

  return {
    riskScore,
    riskTier: getRiskTier(riskScore),
    verifiedReportCount: verifiedReports.length,
    distinctBusinessCount,
    mostCommonReason,
    lastReportedAt,
  };
}

export class RiskScoreService {
  constructor(
    private readonly profileRepo: CustomerProfileRepository = customerProfileRepository
  ) {}

  async recalculateForCustomer(
    customerProfileId: string,
    now: Date = new Date()
  ): Promise<{ profile: CustomerProfile; calculation: RiskScoreCalculationResult }> {
    const verifiedReports = await this.profileRepo.findVerifiedReportsForCustomer(
      customerProfileId
    );
    const calculation = calculateRiskScore(verifiedReports, now);

    const profile = await this.profileRepo.updateRiskMetrics(customerProfileId, {
      riskScore: calculation.riskScore,
      verifiedReportCount: calculation.verifiedReportCount,
      distinctBusinessCount: calculation.distinctBusinessCount,
      lastReportedAt: calculation.lastReportedAt,
    });

    return { profile, calculation };
  }
}

export const riskScoreService = new RiskScoreService();
