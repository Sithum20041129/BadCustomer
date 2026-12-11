import { CountryCode, parsePhoneNumberFromString } from "libphonenumber-js";
import { AppError } from "../middlewares/errorHandler";

export const DEFAULT_PHONE_REGION: CountryCode = "LK";

/**
 * Normalizes a phone number string into strict E.164 format (e.g., "+94771234567").
 * Defaults to Sri Lanka (LK) for local numbers while supporting international E.164 inputs.
 */
export function normalizePhoneToE164(
  rawPhone: string,
  defaultCountry: CountryCode = DEFAULT_PHONE_REGION
): string {
  const trimmed = rawPhone.trim();
  if (!trimmed) {
    throw new AppError(400, "INVALID_PHONE_NUMBER", "Phone number is required");
  }

  // Handle international prefix "00" (e.g., 0094771234567 -> +94771234567)
  const sanitized = trimmed.startsWith("00") ? `+${trimmed.slice(2)}` : trimmed;

  const parsed = parsePhoneNumberFromString(sanitized, defaultCountry);
  if (!parsed || !parsed.isValid()) {
    throw new AppError(
      400,
      "INVALID_PHONE_NUMBER",
      "Invalid phone number. Provide a valid local or international E.164 phone number."
    );
  }

  return parsed.number; // Strict E.164 string
}
