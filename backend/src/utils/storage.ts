import crypto from "crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../config/env";
import { AppError } from "../middlewares/errorHandler";

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface PresignedUploadResult {
  uploadUrl: string;
  publicUrl: string;
  objectKey: string;
  expiresInSeconds: number;
  provider: "local" | "s3";
}

let cachedS3Client: S3Client | null = null;

function getS3Client(): S3Client {
  if (!cachedS3Client) {
    if (!env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
      throw new AppError(
        500,
        "STORAGE_NOT_CONFIGURED",
        "S3/R2 storage credentials are not configured"
      );
    }

    cachedS3Client = new S3Client({
      region: env.S3_REGION,
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    });
  }
  return cachedS3Client;
}

export async function generateProofUploadUrl(params: {
  businessId: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<PresignedUploadResult> {
  const { businessId, contentType, expiresInSeconds = 300 } = params;
  const ext = ALLOWED_MIME_EXTENSIONS[contentType];

  if (!ext) {
    throw new AppError(
      400,
      "UNSUPPORTED_MEDIA_TYPE",
      `Unsupported content type. Allowed types: ${Object.keys(ALLOWED_MIME_EXTENSIONS).join(", ")}`
    );
  }

  const fileId = crypto.randomUUID();
  const objectKey = `proofs/${businessId}/${fileId}.${ext}`;

  if (env.STORAGE_PROVIDER === "local") {
    const baseUrl = env.LOCAL_UPLOAD_BASE_URL.replace(/\/+$/, "");
    const encodedKey = encodeURIComponent(objectKey);
    return {
      uploadUrl: `${baseUrl}/${encodedKey}`,
      publicUrl: `${baseUrl}/${encodedKey}`,
      objectKey,
      expiresInSeconds,
      provider: "local",
    };
  }

  const client = getS3Client();
  const command = new PutObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: objectKey,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: expiresInSeconds,
  });

  const publicBase = env.S3_PUBLIC_BASE_URL
    ? env.S3_PUBLIC_BASE_URL.replace(/\/+$/, "")
    : `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com`;

  return {
    uploadUrl,
    publicUrl: `${publicBase}/${objectKey}`,
    objectKey,
    expiresInSeconds,
    provider: "s3",
  };
}
