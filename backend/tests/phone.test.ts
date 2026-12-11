import { describe, expect, it } from "vitest";
import { AppError } from "../src/middlewares/errorHandler";
import { normalizePhoneToE164 } from "../src/utils/phone";

describe("normalizePhoneToE164", () => {
  it("normalizes Sri Lankan local formats to strict E.164 (+94...)", () => {
    expect(normalizePhoneToE164("077-123-4567")).toBe("+94771234567");
    expect(normalizePhoneToE164("0771234567")).toBe("+94771234567");
    expect(normalizePhoneToE164("77 123 4567")).toBe("+94771234567");
    expect(normalizePhoneToE164("+94 77 123 4567")).toBe("+94771234567");
    expect(normalizePhoneToE164("0094771234567")).toBe("+94771234567");
    expect(normalizePhoneToE164("011-234-5678")).toBe("+94112345678");
  });

  it("supports international E.164 phone numbers", () => {
    expect(normalizePhoneToE164("+1 415 555 2671")).toBe("+14155552671");
    expect(normalizePhoneToE164("+44 7911 123456")).toBe("+447911123456");
    expect(normalizePhoneToE164("00447911123456")).toBe("+447911123456");
  });

  it("throws AppError(400) for empty or invalid numbers", () => {
    expect(() => normalizePhoneToE164("")).toThrow(AppError);
    expect(() => normalizePhoneToE164("   ")).toThrow(AppError);
    expect(() => normalizePhoneToE164("12345")).toThrow(AppError);
    expect(() => normalizePhoneToE164("not-a-phone")).toThrow(AppError);

    try {
      normalizePhoneToE164("077-12");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(400);
      expect((err as AppError).code).toBe("INVALID_PHONE_NUMBER");
    }
  });
});
