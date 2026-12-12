import dotenv from "dotenv";
import { z } from "zod";

// Safe in both Node.js and Cloudflare Workers (where fs/dotenv is a no-op)
try {
  dotenv.config();
} catch {
  // Ignored in Workers runtime
}

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://postgres:postgres@localhost:5432/badcustomer?schema=public"),
  PHONE_HASH_SECRET: z
    .string()
    .min(16, "PHONE_HASH_SECRET must be at least 16 characters")
    .default("dev-change-me-to-a-strong-random-hmac-secret-key"),
  CLERK_PUBLISHABLE_KEY: z.string().optional(),
  CLERK_SECRET_KEY: z.string().optional(),
  CLERK_WEBHOOK_SECRET: z.string().optional(),
  SUPER_ADMIN_EMAILS: z.string().optional(),
  STORAGE_PROVIDER: z.enum(["local", "s3"]).default("local"),
  LOCAL_UPLOAD_BASE_URL: z.string().default("http://localhost:4000/api/v1/uploads/local"),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: z.string().default("badcustomer-proofs"),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_BASE_URL: z.string().optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment configuration");
}

export const env: AppEnv = { ...parsed.data };

/**
 * Populates runtime environment values from Cloudflare Worker bindings
 * so all shared services, repositories, and utilities work identically on Workers.
 */
export function syncWorkerEnv(bindings: Record<string, unknown>): void {
  const stringBindings: Record<string, string> = {};
  for (const [key, value] of Object.entries(bindings)) {
    if (typeof value === "string") {
      stringBindings[key] = value;
      if (typeof process !== "undefined" && process.env) {
        process.env[key] = value;
      }
    }
  }

  const next = envSchema.safeParse({ ...process.env, ...stringBindings });
  if (next.success) {
    Object.assign(env, next.data);
  }
}
