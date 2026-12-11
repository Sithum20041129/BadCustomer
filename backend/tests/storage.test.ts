import { describe, expect, it } from "vitest";
import { AppError } from "../src/middlewares/errorHandler";
import { generateProofUploadUrl } from "../src/utils/storage";

describe("generateProofUploadUrl (local mock storage fallback)", () => {
  it("generates a local upload URL and object key for allowed image MIME types", async () => {
    const result = await generateProofUploadUrl({
      businessId: "biz_123",
      contentType: "image/jpeg",
    });

    expect(result.provider).toBe("local");
    expect(result.objectKey).toMatch(/^proofs\/biz_123\/.+\.jpg$/);
    expect(result.uploadUrl).toContain(encodeURIComponent(result.objectKey));
    expect(result.publicUrl).toBe(result.uploadUrl);
    expect(result.expiresInSeconds).toBe(300);
  });

  it("rejects unsupported MIME types with AppError(400)", async () => {
    await expect(
      generateProofUploadUrl({
        businessId: "biz_123",
        contentType: "application/pdf",
      })
    ).rejects.toThrow(AppError);
  });
});
