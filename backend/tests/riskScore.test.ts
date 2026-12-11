import { describe, expect, it } from "vitest";
import {
  calculateRiskScore,
  getRiskTier,
  getTimeDecayFactor,
  ScorableReport,
} from "../src/services/riskScore.service";

const FIXED_NOW = new Date("2026-12-11T00:00:00.000Z");

function daysAgo(days: number): Date {
  return new Date(FIXED_NOW.getTime() - days * 24 * 60 * 60 * 1000);
}

describe("getRiskTier", () => {
  it("maps boundary values accurately to LOW, MEDIUM, and HIGH", () => {
    expect(getRiskTier(0)).toBe("LOW");
    expect(getRiskTier(25)).toBe("LOW");
    expect(getRiskTier(26)).toBe("MEDIUM");
    expect(getRiskTier(60)).toBe("MEDIUM");
    expect(getRiskTier(61)).toBe("HIGH");
    expect(getRiskTier(100)).toBe("HIGH");
  });
});

describe("getTimeDecayFactor", () => {
  it("applies 100% weight within 6 months, 50% after 6 months, and 20% after 12 months", () => {
    expect(getTimeDecayFactor(daysAgo(10), FIXED_NOW)).toBe(1.0);
    expect(getTimeDecayFactor(new Date("2026-06-11T00:00:00.000Z"), FIXED_NOW)).toBe(1.0);
    expect(getTimeDecayFactor(new Date("2026-06-10T23:59:59.000Z"), FIXED_NOW)).toBe(0.5);
    expect(getTimeDecayFactor(new Date("2025-12-11T00:00:00.000Z"), FIXED_NOW)).toBe(0.5);
    expect(getTimeDecayFactor(new Date("2025-12-10T23:59:59.000Z"), FIXED_NOW)).toBe(0.2);
  });
});

describe("calculateRiskScore", () => {
  it("returns zeroed LOW risk when there are no reports", () => {
    const result = calculateRiskScore([], FIXED_NOW);
    expect(result).toEqual({
      riskScore: 0,
      riskTier: "LOW",
      verifiedReportCount: 0,
      distinctBusinessCount: 0,
      mostCommonReason: null,
      lastReportedAt: null,
    });
  });

  it("ignores PENDING, REJECTED, and RESOLVED reports", () => {
    const reports: ScorableReport[] = [
      { businessId: "b1", reason: "ABUSIVE_BEHAVIOR", status: "PENDING", createdAt: daysAgo(1) },
      { businessId: "b2", reason: "REFUSED_AT_DOORSTEP", status: "REJECTED", createdAt: daysAgo(2) },
      { businessId: "b3", reason: "UNREACHABLE_FAKE_NUMBER", status: "RESOLVED", createdAt: daysAgo(3) },
    ];

    const result = calculateRiskScore(reports, FIXED_NOW);
    expect(result.riskScore).toBe(0);
    expect(result.riskTier).toBe("LOW");
    expect(result.verifiedReportCount).toBe(0);
    expect(result.distinctBusinessCount).toBe(0);
    expect(result.mostCommonReason).toBeNull();
    expect(result.lastReportedAt).toBeNull();
  });

  it("calculates exact base weights for a single business without multiplier", () => {
    const singleRefused = calculateRiskScore(
      [{ businessId: "b1", reason: "REFUSED_AT_DOORSTEP", status: "VERIFIED", createdAt: daysAgo(5) }],
      FIXED_NOW
    );
    expect(singleRefused.riskScore).toBe(25);
    expect(singleRefused.riskTier).toBe("LOW");

    const singleFake = calculateRiskScore(
      [{ businessId: "b1", reason: "UNREACHABLE_FAKE_NUMBER", status: "VERIFIED", createdAt: daysAgo(5) }],
      FIXED_NOW
    );
    expect(singleFake.riskScore).toBe(20);

    const singleRescheduled = calculateRiskScore(
      [{ businessId: "b1", reason: "REPEATEDLY_RESCHEDULED", status: "VERIFIED", createdAt: daysAgo(5) }],
      FIXED_NOW
    );
    expect(singleRescheduled.riskScore).toBe(10);

    const singleAbusive = calculateRiskScore(
      [{ businessId: "b1", reason: "ABUSIVE_BEHAVIOR", status: "VERIFIED", createdAt: daysAgo(5) }],
      FIXED_NOW
    );
    expect(singleAbusive.riskScore).toBe(30);
    expect(singleAbusive.riskTier).toBe("MEDIUM");
  });

  it("applies 1.3x multiplier only when distinctBusinessCount >= 2", () => {
    const sameBusinessReports: ScorableReport[] = [
      { businessId: "b1", reason: "REFUSED_AT_DOORSTEP", status: "VERIFIED", createdAt: daysAgo(10) },
      { businessId: "b1", reason: "REFUSED_AT_DOORSTEP", status: "VERIFIED", createdAt: daysAgo(2) },
    ];
    const sameBizResult = calculateRiskScore(sameBusinessReports, FIXED_NOW);
    expect(sameBizResult.distinctBusinessCount).toBe(1);
    expect(sameBizResult.riskScore).toBe(50);
    expect(sameBizResult.riskTier).toBe("MEDIUM");

    const multiBusinessReports: ScorableReport[] = [
      { businessId: "b1", reason: "REFUSED_AT_DOORSTEP", status: "VERIFIED", createdAt: daysAgo(10) },
      { businessId: "b2", reason: "REFUSED_AT_DOORSTEP", status: "VERIFIED", createdAt: daysAgo(2) },
    ];
    const multiBizResult = calculateRiskScore(multiBusinessReports, FIXED_NOW);
    expect(multiBizResult.distinctBusinessCount).toBe(2);
    expect(multiBizResult.riskScore).toBe(65); // 50 * 1.3 = 65
    expect(multiBizResult.riskTier).toBe("HIGH");
  });

  it("applies time decay accurately across age brackets", () => {
    const reports: ScorableReport[] = [
      // Within 6 months: 25 * 1.0 = 25
      { businessId: "b1", reason: "REFUSED_AT_DOORSTEP", status: "VERIFIED", createdAt: daysAgo(30) },
      // 8 months old (> 6m, <= 12m): 20 * 0.5 = 10
      { businessId: "b2", reason: "UNREACHABLE_FAKE_NUMBER", status: "VERIFIED", createdAt: daysAgo(240) },
      // 14 months old (> 12m): 30 * 0.2 = 6
      { businessId: "b1", reason: "ABUSIVE_BEHAVIOR", status: "VERIFIED", createdAt: daysAgo(420) },
    ];

    // Raw sum = 25 + 10 + 6 = 41; distinctBusinessCount = 2 -> 41 * 1.3 = 53.3 -> 53
    const result = calculateRiskScore(reports, FIXED_NOW);
    expect(result.riskScore).toBe(53);
    expect(result.riskTier).toBe("MEDIUM");
    expect(result.verifiedReportCount).toBe(3);
    expect(result.distinctBusinessCount).toBe(2);
    expect(result.lastReportedAt).toEqual(daysAgo(30));
  });

  it("caps the final risk score at 100", () => {
    const reports: ScorableReport[] = [
      { businessId: "b1", reason: "ABUSIVE_BEHAVIOR", status: "VERIFIED", createdAt: daysAgo(1) },
      { businessId: "b2", reason: "ABUSIVE_BEHAVIOR", status: "VERIFIED", createdAt: daysAgo(2) },
      { businessId: "b3", reason: "ABUSIVE_BEHAVIOR", status: "VERIFIED", createdAt: daysAgo(3) },
      { businessId: "b4", reason: "REFUSED_AT_DOORSTEP", status: "VERIFIED", createdAt: daysAgo(4) },
    ];

    const result = calculateRiskScore(reports, FIXED_NOW);
    expect(result.riskScore).toBe(100);
    expect(result.riskTier).toBe("HIGH");
    expect(result.mostCommonReason).toBe("ABUSIVE_BEHAVIOR");
  });
});
