const ADDRESS_ABBREVIATIONS: Record<string, string> = {
  rd: "road",
  st: "street",
  ave: "avenue",
  av: "avenue",
  no: "number",
  apt: "apartment",
  fl: "floor",
  blvd: "boulevard",
  ln: "lane",
  dr: "drive",
};

/**
 * Normalizes a Sri Lankan NIC (old 9-digit + V/X or modern 12-digit).
 * Returns uppercase trimmed string without spaces or dashes.
 */
export function normalizeNic(rawNic: string): string {
  return rawNic.trim().replace(/[\s-]+/g, "").toUpperCase();
}

/**
 * Converts a 9-digit+V/X Sri Lankan NIC (e.g. "951234567V") to its 12-digit equivalent
 * ("199512304567") for cross-format matching, or returns null if not 9-digit+V/X.
 */
function oldNicToModern(nic: string): string | null {
  const match = /^(\d{2})(\d{3})(\d{4})[VX]$/.exec(nic);
  if (!match) return null;
  const [, yy, ddd, serial] = match;
  return `19${yy}${ddd}0${serial}`;
}

export function nicsMatch(rawA?: string | null, rawB?: string | null): boolean {
  if (!rawA || !rawB) return false;
  const a = normalizeNic(rawA);
  const b = normalizeNic(rawB);
  if (!a || !b) return false;
  if (a === b) return true;

  const modernA = oldNicToModern(a) ?? a;
  const modernB = oldNicToModern(b) ?? b;
  return modernA === modernB;
}

/**
 * Normalizes an email address:
 * - Lowercases and trims
 * - For gmail.com / googlemail.com, strips dots and +tag aliases in the local part
 *   and canonicalizes domain to gmail.com.
 */
export function normalizeEmail(rawEmail: string): string {
  const trimmed = rawEmail.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex <= 0) return trimmed;

  let local = trimmed.slice(0, atIndex);
  let domain = trimmed.slice(atIndex + 1);

  if (domain === "googlemail.com") {
    domain = "gmail.com";
  }

  if (domain === "gmail.com") {
    const plusIndex = local.indexOf("+");
    if (plusIndex !== -1) {
      local = local.slice(0, plusIndex);
    }
    local = local.replace(/\./g, "");
  }

  return `${local}@${domain}`;
}

/**
 * Normalizes a name or address string:
 * - Lowercases
 * - Removes punctuation
 * - Expands common abbreviations (rd -> road, st -> street, ave -> avenue, no -> number, apt -> apartment)
 * - Returns sorted unique tokens (word-order independent)
 */
export function normalizeTextTokens(rawText: string): string[] {
  const cleaned = rawText
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim();

  if (!cleaned) return [];

  const tokens = cleaned
    .split(/\s+/)
    .map((token) => ADDRESS_ABBREVIATIONS[token] ?? token)
    .filter(Boolean);

  return Array.from(new Set(tokens)).sort();
}
