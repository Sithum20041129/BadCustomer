import { RejectionReason, ReportStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  computeTokenSetSimilarity,
  evaluateIdentityAndRisk,
} from "../src/services/identityRisk.service";
import {
  nicsMatch,
  normalizeEmail,
  normalizeNic,
  normalizeTextTokens,
} from "../src/utils/normalize";

describe("Normalization helpers", () => {
  it("normalizes old 9-digit+V/X and modern 12-digit NICs and matches equivalents", () => {
    expect(normalizeNic(" 951234567v ")).toBe("951234567V");
    expect(nicsMatch("951234567v", "199512304567")).toBe(true);
    expect(nicsMatch("951234567V", "951234568V")).toBe(false);
  });

  it("normalizes Gmail dots, +tag aliases, and googlemail.com domain", () => {
    expect(normalizeEmail("J.Doe+cod@googlemail.com")).toBe("jdoe@gmail.com");
    expect(normalizeEmail("jdoe@gmail.com")).toBe("jdoe@gmail.com");
    expect(normalizeEmail("User.Name+tag@outlook.com")).toBe("user.name+tag@outlook.com");
  });

  it("expands address abbreviations and ignores punctuation & word order", () => {
    expect(normalizeTextTokens("No. 42, Galle Rd, Apt 3B")).toEqual(
      normalizeTextTokens("apartment 3b galle road number 42")
    );
  });
});

describe("Identity resolution & Bad Percentage engine", () => {
  const now = new Date("2026-12-12T12:00:00Z");

  it("assigns 100% confidence for exact NIC or normalized Gmail anchor match", () => {
    const result = evaluateIdentityAndRisk(
      {
        phone: "0771111111",
        nic: "951234567v",
        email: "kamal.perera+shop@googlemail.com",
      },
      [
        {
          id: "r1",
          businessId: "b1",
          phone: "0771111111",
          nic: "199512304567",
          email: "kamalperera@gmail.com",
          reason: RejectionReason.REFUSED_AT_DOORSTEP,
          status: ReportStatus.VERIFIED,
          createdAt: new Date("2026-12-02T12:00:00Z"),
        },
      ],
      now
    );

    expect(result.match_found).toBe(true);
    expect(result.match_type).toBe("exact_anchor");
    expect(result.matched_on).toEqual(expect.arrayContaining(["nic", "email"]));
    expect(result.identity_match_confidence).toBe(100);
    expect(result.bad_percentage).toBe(25);
    expect(result.risk_tier).toBe("low");
    expect(result.metrics.most_recent_return_days_ago).toBe(10);
  });

  it("withholds reports with conflicting exact identifiers", () => {
    const result = evaluateIdentityAndRisk(
      { phone: "0779999999", email: "buyer@example.com" },
      [
        {
          id: "r1",
          businessId: "b1",
          phone: "0771111111",
          email: "buyer@example.com",
          reason: RejectionReason.REFUSED_AT_DOORSTEP,
          status: ReportStatus.VERIFIED,
          createdAt: now,
        },
      ],
      now
    );

    expect(result.match_found).toBe(false);
    expect(result.metrics.total_reported_returns).toBe(0);
  });

  it("rejects fuzzy match when address matches (shared building) but name does not", () => {
    const result = evaluateIdentityAndRisk(
      {
        name: "Nimali Fernando",
        address: "No 42 Galle Rd Apt 3B Dehiwala",
      },
      [
        {
          id: "r1",
          businessId: "b1",
          name: "Kasun Silva",
          address: "Number 42 Galle Road Apartment 3B Dehiwala",
          reason: RejectionReason.REFUSED_AT_DOORSTEP,
          status: ReportStatus.VERIFIED,
          createdAt: new Date("2026-12-01T12:00:00Z"),
        },
      ],
      now
    );

    expect(result.match_found).toBe(false);
    expect(result.match_type).toBe("none");
    expect(result.bad_percentage).toBe(0);
  });

  it("performs fuzzy pair match and scales Bad Percentage by confidence", () => {
    const simName = computeTokenSetSimilarity("Kamal Perera", "Kamal S. Perera");
    const simAddr = computeTokenSetSimilarity(
      "No. 42 Galle Rd, Dehiwala",
      "Number 42, Galle Road, Dehiwala"
    );
    expect(simName).toBeGreaterThanOrEqual(75);
    expect(simAddr).toBeGreaterThanOrEqual(80);

    const result = evaluateIdentityAndRisk(
      {
        name: "Kamal Perera",
        address: "No. 42 Galle Rd, Dehiwala",
      },
      [
        {
          id: "r1",
          businessId: "b1",
          name: "Kamal S. Perera",
          address: "Number 42, Galle Road, Dehiwala",
          reason: RejectionReason.REFUSED_AT_DOORSTEP,
          status: ReportStatus.VERIFIED,
          createdAt: new Date("2026-12-01T12:00:00Z"),
        },
        {
          id: "r2",
          businessId: "b2",
          name: "Kamal S. Perera",
          address: "Number 42, Galle Road, Dehiwala",
          reason: RejectionReason.REFUSED_AT_DOORSTEP,
          status: ReportStatus.VERIFIED,
          createdAt: new Date("2026-11-20T12:00:00Z"),
        },
      ],
      now
    );

    expect(result.match_found).toBe(true);
    expect(result.match_type).toBe("fuzzy_pair");
    expect(result.matched_on).toEqual(["name_and_address"]);
    expect(result.identity_match_confidence).toBeGreaterThanOrEqual(70);
    expect(result.identity_match_confidence).toBeLessThanOrEqual(95);
    expect(result.metrics.total_reported_returns).toBe(2);
    expect(result.metrics.unique_reporting_stores).toBe(2);
    // Raw score = (25 + 25) * 1.3 = 65; scaled by < 100% confidence -> < 65
    expect(result.bad_percentage).toBeLessThan(65);
  });
});
