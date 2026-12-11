import fs from "fs/promises";
import path from "path";
import { env } from "../config/env";
import { AppError } from "../middlewares/errorHandler";
import { generateProofUploadUrl } from "../utils/storage";

const LOCAL_UPLOAD_DIR = path.resolve(process.cwd(), "uploads");

function resolveSafeLocalPath(encodedKey: string): string {
  const decodedKey = decodeURIComponent(encodedKey);
  const safeName = decodedKey.replace(/[^a-zA-Z0-9._/-]/g, "_");
  const fullPath = path.resolve(LOCAL_UPLOAD_DIR, safeName);

  if (!fullPath.startsWith(LOCAL_UPLOAD_DIR)) {
    throw new AppError(400, "INVALID_OBJECT_KEY", "Invalid upload object key");
  }

  return fullPath;
}

export class UploadService {
  async createPresignedProofUpload(businessId: string, contentType: string) {
    return generateProofUploadUrl({ businessId, contentType });
  }

  async saveLocalMockFile(encodedKey: string, buffer: Buffer): Promise<{ objectKey: string; size: number }> {
    if (env.STORAGE_PROVIDER !== "local") {
      throw new AppError(404, "LOCAL_STORAGE_DISABLED", "Local mock upload endpoint is disabled");
    }

    if (!buffer || buffer.length === 0) {
      throw new AppError(400, "EMPTY_FILE", "Uploaded file body is empty");
    }

    const targetPath = resolveSafeLocalPath(encodedKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);

    return {
      objectKey: decodeURIComponent(encodedKey),
      size: buffer.length,
    };
  }

  async readLocalMockFile(encodedKey: string): Promise<{ buffer: Buffer; contentType: string }> {
    if (env.STORAGE_PROVIDER !== "local") {
      throw new AppError(404, "LOCAL_STORAGE_DISABLED", "Local mock storage is disabled");
    }

    const targetPath = resolveSafeLocalPath(encodedKey);
    try {
      const buffer = await fs.readFile(targetPath);
      const ext = path.extname(targetPath).toLowerCase();
      const contentType =
        ext === ".png"
          ? "image/png"
          : ext === ".webp"
            ? "image/webp"
            : "image/jpeg";
      return { buffer, contentType };
    } catch {
      throw new AppError(404, "FILE_NOT_FOUND", "Uploaded proof image not found");
    }
  }
}

export const uploadService = new UploadService();
