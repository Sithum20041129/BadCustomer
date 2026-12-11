import crypto from "crypto";
import { env } from "../config/env";

/**
 * Computes a deterministic HMAC-SHA256 hex digest for a normalized E.164 phone number.
 * Never store or query raw phone numbers on CustomerProfile.
 */
export function hashPhoneNumber(
  e164Phone: string,
  secret: string = env.PHONE_HASH_SECRET
): string {
  const normalizedInput = e164Phone.trim();
  if (!normalizedInput) {
    throw new Error("Cannot hash an empty phone number");
  }
  if (!secret) {
    throw new Error("PHONE_HASH_SECRET is required to hash phone numbers");
  }

  return crypto
    .createHmac("sha256", secret)
    .update(normalizedInput, "utf8")
    .digest("hex");
}
