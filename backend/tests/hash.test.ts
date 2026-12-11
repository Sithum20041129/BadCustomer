import { describe, expect, it } from "vitest";
import { hashPhoneNumber } from "../src/utils/hash";

describe("hashPhoneNumber (HMAC-SHA256)", () => {
  const secretA = "test-secret-key-alpha-123456";
  const secretB = "test-secret-key-beta-654321";

  it("produces a deterministic 64-character lowercase hex HMAC-SHA256 digest", () => {
    const hash1 = hashPhoneNumber("+94771234567", secretA);
    const hash2 = hashPhoneNumber("+94771234567", secretA);

    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
  });

  it("produces different hashes for different secrets", () => {
    const hashA = hashPhoneNumber("+94771234567", secretA);
    const hashB = hashPhoneNumber("+94771234567", secretB);

    expect(hashA).not.toBe(hashB);
  });

  it("produces different hashes for different phone numbers", () => {
    const hash1 = hashPhoneNumber("+94771234567", secretA);
    const hash2 = hashPhoneNumber("+94771234568", secretA);

    expect(hash1).not.toBe(hash2);
  });

  it("throws when phone number or secret is empty", () => {
    expect(() => hashPhoneNumber("", secretA)).toThrow();
    expect(() => hashPhoneNumber("   ", secretA)).toThrow();
    expect(() => hashPhoneNumber("+94771234567", "")).toThrow();
  });
});
