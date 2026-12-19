import { RejectionReason, ReportStatus } from "@prisma/client";
import { hashPhoneNumber } from "../utils/hash";
import {
  nicsMatch,
  normalizeEmail,
  normalizeTextTokens,
} from "../utils/normalize";
import { normalizePhoneToE164 } from "../utils/phone";
import {
  DISTINCT_BUSINESS_MULTIPLIER,
  getTimeDecayFactor,
  MAX_RISK_SCORE,
  REASON_BASE_WEIGHTS,
} from "./riskScore.service";

export type MatchType = "exact_anchor" | "fuzzy_pair" | "none";
export type MatchedField = "phone" | "nic" | "email" | "name_and_address";
export type EngineRiskTier = "low" | "moderate" | "high";

export interface IncomingOrderInput {
  phone?: string | null;
  nic?: string | null;
  email?: string | null;
  name?: string | null;
  address?: string | null;
}

export interface CandidateHistoricalRecord {
  id: string;
  businessId: string;
  phoneHash?: string | null;
  phone?: string | null;
  nic?: string | null;
  email?: string | null;
  name?: string | null;
  address?: string | null;
  reason: RejectionReason;
  status: ReportStatus;
  createdAt: Date;
  deliveryAttemptAt?: Date | null;
}

export interface IdentityRiskEvaluation {
  match_found: boolean;
  match_type: MatchType;
  matched_on: MatchedField[];
  identity_match_confidence: number;
  bad_percentage: number;
  risk_tier: EngineRiskTier;
  metrics: {
    total_reported_returns: number;
    pending_report_count: number;
    unique_reporting_stores: number;
    most_recent_return_days_ago: number | null;
  };
  reasoning: string;
}

/**
 * Lightweight phonetic key (Soundex-inspired) for catching spelling/phonetic variations.
 */
function phoneticCode(word: string): string {
  const clean = word.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!clean) return "";
  if (/^\d+$/.test(clean)) return clean;

  const first = clean[0];
  const map: Record<string, string> = {
    b: "1", f: "1", p: "1", v: "1",
    c: "2", g: "2", j: "2", k: "2", q: "2", s: "2", x: "2", z: "2",
    d: "3", t: "3",
    l: "4",
    m: "5", n: "5",
    r: "6",
  };

  let code = first;
  let prev = map[first] ?? "";
  for (let i = 1; i < clean.length; i++) {
    const ch = clean[i];
    const mapped = map[ch] ?? "";
    if (mapped && mapped !== prev) {
      code += mapped;
    }
    if (ch !== "h" && ch !== "w") {
      prev = mapped;
    }
  }
  return code.slice(0, 4);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  // Numeric tokens (like house numbers or postal codes) must match exactly
  if (/^\d+$/.test(a) || /^\d+$/.test(b)) {
    return a === b ? 1 : 0;
  }

  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;

  const editSim = 1 - levenshtein(a, b) / maxLen;
  const phoneticBonus = phoneticCode(a) === phoneticCode(b) && maxLen >= 3 ? 0.85 : 0;
  return Math.max(editSim, phoneticBonus);
}

/**
 * Computes 0-100 similarity between two strings using order-independent token-set
 * overlap combined with phonetic/edit-distance matching for typos and partial matches.
 */
export function computeTokenSetSimilarity(rawA?: string | null, rawB?: string | null): number {
  if (!rawA || !rawB) return 0;
  const tokensA = normalizeTextTokens(rawA);
  const tokensB = normalizeTextTokens(rawB);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const [smaller, larger] =
    tokensA.length <= tokensB.length ? [tokensA, tokensB] : [tokensB, tokensA];

  let matchedWeight = 0;
  for (const tokA of smaller) {
    let best = 0;
    for (const tokB of larger) {
      const sim = tokenSimilarity(tokA, tokB);
      if (sim > best) best = sim;
    }
    if (best >= 0.72) {
      matchedWeight += best;
    }
  }

  const overlapRatio = matchedWeight / smaller.length;
  const sizeRatio = smaller.length / larger.length;
  // Blend subset coverage (for missing middle names / partial addresses) with full set balance
  const score = (overlapRatio * 0.75 + overlapRatio * sizeRatio * 0.25) * 100;
  return Math.round(Math.min(100, Math.max(0, score)));
}

function safePhoneHash(rawPhone?: string | null): string | null {
  if (!rawPhone || !rawPhone.trim()) return null;
  try {
    return hashPhoneNumber(normalizePhoneToE164(rawPhone));
  } catch {
    return null;
  }
}

export function getEngineRiskTier(badPercentage: number): EngineRiskTier {
  if (badPercentage <= 25) return "low";
  if (badPercentage <= 60) return "moderate";
  return "high";
}

/**
 * Evaluates an incoming order against candidate historical records,
 * performing identity resolution and calculating a confidence-scaled Bad Percentage (0-100).
 */
export function evaluateIdentityAndRisk(
  incoming: IncomingOrderInput,
  candidates: CandidateHistoricalRecord[],
  now: Date = new Date()
): IdentityRiskEvaluation {
  const incomingPhoneHash = safePhoneHash(incoming.phone);
  const incomingEmail = incoming.email?.trim() ? normalizeEmail(incoming.email) : null;

  const exactMatches: CandidateHistoricalRecord[] = [];
  const exactMatchedFields = new Set<MatchedField>();

  const fuzzyMatches: Array<{ record: CandidateHistoricalRecord; confidence: number }> = [];

  for (const candidate of candidates) {
    const pending = candidate.status === ReportStatus.PENDING;
    if (candidate.status !== ReportStatus.VERIFIED && !pending) continue;

    const candidatePhoneHash = candidate.phoneHash ?? safePhoneHash(candidate.phone);
    const phoneHit = Boolean(
      incomingPhoneHash && candidatePhoneHash && incomingPhoneHash === candidatePhoneHash
    );
    const nicHit = nicsMatch(incoming.nic, candidate.nic);
    const emailHit = Boolean(
      incomingEmail &&
        candidate.email?.trim() &&
        normalizeEmail(candidate.email) === incomingEmail
    );

    const hasConflictingAnchor =
      (incomingPhoneHash && candidatePhoneHash && !phoneHit) ||
      (incoming.nic?.trim() && candidate.nic?.trim() && !nicHit) ||
      (incomingEmail && candidate.email?.trim() && !emailHit);
    if (hasConflictingAnchor) continue;

    if (phoneHit || nicHit || emailHit) {
      exactMatches.push(candidate);
      if (phoneHit) exactMatchedFields.add("phone");
      if (nicHit) exactMatchedFields.add("nic");
      if (emailHit) exactMatchedFields.add("email");
      continue;
    }

    if (pending) continue;

    // Rule 2: Fuzzy Pair Match (strict guardrail: name >= 75 AND address >= 80)
    if (incoming.name && incoming.address && candidate.name && candidate.address) {
      const nameSim = computeTokenSetSimilarity(incoming.name, candidate.name);
      const addressSim = computeTokenSetSimilarity(incoming.address, candidate.address);

      if (nameSim >= 75 && addressSim >= 80) {
        const rawConf = Math.round(nameSim * 0.45 + addressSim * 0.55);
        const clampedConf = Math.min(95, Math.max(70, rawConf));
        fuzzyMatches.push({ record: candidate, confidence: clampedConf });
      }
    }
  }

  const isExact = exactMatches.length > 0;
  const isFuzzy = !isExact && fuzzyMatches.length > 0;

  if (!isExact && !isFuzzy) {
    return {
      match_found: false,
      match_type: "none",
      matched_on: [],
      identity_match_confidence: 0,
      bad_percentage: 0,
      risk_tier: "low",
      metrics: {
        total_reported_returns: 0,
        pending_report_count: 0,
        unique_reporting_stores: 0,
        most_recent_return_days_ago: null,
      },
      reasoning: "No matching return history was found across the network.",
    };
  }

  const matchedRecords = isExact ? exactMatches : fuzzyMatches.map((m) => m.record);
  const identityMatchConfidence = isExact
    ? 100
    : Math.max(...fuzzyMatches.map((m) => m.confidence));
  const matchedOn: MatchedField[] = isExact
    ? Array.from(exactMatchedFields)
    : ["name_and_address"];

  const distinctBusinesses = new Set<string>();
  let rawWeightedSum = 0;
  let mostRecentDate: Date | null = null;

  const verifiedRecords = matchedRecords.filter((record) => record.status === ReportStatus.VERIFIED);
  const pendingCount = matchedRecords.length - verifiedRecords.length;
  for (const record of verifiedRecords) {
    distinctBusinesses.add(record.businessId);
    const baseWeight = REASON_BASE_WEIGHTS[record.reason];
    const decay = getTimeDecayFactor(record.deliveryAttemptAt ?? record.createdAt, now);
    rawWeightedSum += baseWeight * decay;

    if (!mostRecentDate || record.createdAt.getTime() > mostRecentDate.getTime()) {
      mostRecentDate = record.createdAt;
    }
  }

  const uniqueStores = distinctBusinesses.size;
  const diversityMultiplier = uniqueStores >= 2 ? DISTINCT_BUSINESS_MULTIPLIER : 1.0;
  const rawScore = Math.min(MAX_RISK_SCORE, Math.round(rawWeightedSum * diversityMultiplier));
  const badPercentage = Math.min(
    MAX_RISK_SCORE,
    Math.max(0, Math.round(rawScore * (identityMatchConfidence / 100)))
  );

  const mostRecentDaysAgo = mostRecentDate
    ? Math.max(0, Math.floor((now.getTime() - mostRecentDate.getTime()) / (1000 * 60 * 60 * 24)))
    : null;

  const matchLabel = isExact
    ? `exact ${matchedOn.join(" & ")} match`
    : `fuzzy name & address match (${identityMatchConfidence}% confidence)`;

  const reasoning = `Identified ${verifiedRecords.length} moderator-verified incident${
    verifiedRecords.length === 1 ? "" : "s"
  } across ${uniqueStores} store${uniqueStores === 1 ? "" : "s"} via ${matchLabel}. Pending reports: ${pendingCount}.`;

  return {
    match_found: true,
    match_type: isExact ? "exact_anchor" : "fuzzy_pair",
    matched_on: matchedOn,
    identity_match_confidence: identityMatchConfidence,
    bad_percentage: badPercentage,
    risk_tier: getEngineRiskTier(badPercentage),
    metrics: {
      total_reported_returns: verifiedRecords.length,
      pending_report_count: pendingCount,
      unique_reporting_stores: uniqueStores,
      most_recent_return_days_ago: mostRecentDaysAgo,
    },
    reasoning,
  };
}
