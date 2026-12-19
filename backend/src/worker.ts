import { createClerkClient, verifyToken } from "@clerk/backend";
import {
  BusinessStatus,
  RejectionReason,
  ReportStatus,
  UserRole,
} from "@prisma/client";
import { Context, Hono, Next } from "hono";
import { z, ZodError } from "zod";
import { env, syncWorkerEnv } from "./config/env";
import { initWorkerPrisma, prisma } from "./config/prisma";
import { AppError } from "./middlewares/errorHandler";
import { getNextUtcDayStart, getUtcDayStart } from "./utils/date";
import { auditLogRepository } from "./repositories/auditLog.repository";
import { userRepository } from "./repositories/user.repository";
import { adminService } from "./services/admin.service";
import { businessService } from "./services/business.service";
import { lookupService } from "./services/lookup.service";
import { reportService } from "./services/report.service";
import { uploadService } from "./services/upload.service";
import { webhookService } from "./services/webhook.service";
import { AuthenticatedUser } from "./types/express";

export interface WorkerBindings {
  DATABASE_URL: string;
  PHONE_HASH_SECRET: string;
  CORS_ORIGIN?: string;
  NODE_ENV?: string;
  CLERK_PUBLISHABLE_KEY?: string;
  CLERK_SECRET_KEY?: string;
  CLERK_WEBHOOK_SECRET?: string;
  SUPER_ADMIN_EMAILS?: string;
  STORAGE_PROVIDER?: string;
  S3_ENDPOINT?: string;
  S3_REGION?: string;
  S3_BUCKET?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
  S3_PUBLIC_BASE_URL?: string;
}

type WorkerEnv = {
  Bindings: WorkerBindings;
  Variables: {
    currentUser: AuthenticatedUser;
  };
};

const app = new Hono<WorkerEnv>();

// 1. Sync Cloudflare Worker env bindings + initialize Neon Prisma adapter per request
app.use("*", async (c, next) => {
  syncWorkerEnv(c.env as unknown as Record<string, unknown>);
  if (c.env?.DATABASE_URL) {
    initWorkerPrisma(c.env.DATABASE_URL);
  }
  await next();
});

// 2. CORS
app.use("/api/*", async (c, next) => {
  const origin = c.req.header("origin") ?? "";
  const allowed = (env.CORS_ORIGIN || "*")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const allowOrigin = allowed.includes("*")
    ? origin || "*"
    : origin && allowed.includes(origin)
      ? origin
      : (allowed[0] ?? "*");

  c.header("Access-Control-Allow-Origin", allowOrigin);
  c.header("Access-Control-Allow-Credentials", "true");
  c.header(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, x-dev-clerk-user-id, x-dev-user-email, x-dev-user-name",
  );
  c.header(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  );
  c.header("Vary", "Origin");

  if (c.req.method === "OPTIONS") {
    return c.body(null, 204);
  }

  await next();
});

function isClerkConfigured(): boolean {
  return Boolean(
    env.CLERK_SECRET_KEY &&
    env.CLERK_PUBLISHABLE_KEY &&
    !env.CLERK_SECRET_KEY.includes("replace_me") &&
    !env.CLERK_PUBLISHABLE_KEY.includes("replace_me"),
  );
}

// 3. Auth, RBAC, Verified-Business, and Daily Lookup Quota middlewares
async function requireAuth(c: Context<WorkerEnv>, next: Next) {
  let clerkUserId: string | null = null;

  if (isClerkConfigured()) {
    const authHeader = c.req.header("authorization") ?? "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "Missing Bearer token");
    }

    try {
      const payload = await verifyToken(token, {
        secretKey: env.CLERK_SECRET_KEY!,
      });
      clerkUserId = payload.sub ?? null;
    } catch {
      throw new AppError(
        401,
        "UNAUTHORIZED",
        "Invalid or expired Clerk session token",
      );
    }
  } else if (env.NODE_ENV !== "production") {
    const devHeader = c.req.header("x-dev-clerk-user-id");
    if (devHeader?.trim()) {
      clerkUserId = devHeader.trim();
    }
  }

  if (!clerkUserId) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  let user = await userRepository.findByClerkUserId(clerkUserId);

  if (!user) {
    if (isClerkConfigured()) {
      const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY! });
      const clerkUser = await clerk.users.getUser(clerkUserId);
      const primaryEmail =
        clerkUser.emailAddresses.find(
          (e) => e.id === clerkUser.primaryEmailAddressId,
        )?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;

      if (!primaryEmail) {
        throw new AppError(
          400,
          "MISSING_EMAIL",
          "Clerk user has no email address",
        );
      }

      const fullName = [clerkUser.firstName, clerkUser.lastName]
        .filter(Boolean)
        .join(" ")
        .trim();

      user = await userRepository.upsertFromClerk({
        clerkUserId,
        email: primaryEmail,
        name: fullName || null,
      });
    } else if (env.NODE_ENV !== "production") {
      const devEmail =
        c.req.header("x-dev-user-email")?.trim() || `${clerkUserId}@dev.local`;
      const devName = c.req.header("x-dev-user-name")?.trim() || "Dev User";
      user = await userRepository.upsertFromClerk({
        clerkUserId,
        email: devEmail,
        name: devName,
      });
    }
  }

  if (!user) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Unable to resolve authenticated user",
    );
  }

  c.set("currentUser", user);
  await next();
}

function requireRoles(...roles: UserRole[]) {
  return async (c: Context<WorkerEnv>, next: Next) => {
    const user = c.get("currentUser");
    if (!roles.includes(user.role)) {
      throw new AppError(
        403,
        "FORBIDDEN",
        `Access denied. Required role: ${roles.join(" or ")}`,
      );
    }
    await next();
  };
}

async function requireVerifiedBusiness(c: Context<WorkerEnv>, next: Next) {
  const user = c.get("currentUser");
  if (!user.business) {
    throw new AppError(
      403,
      "BUSINESS_REQUIRED",
      "You must register a business before accessing this resource",
    );
  }
  if (user.business.status !== BusinessStatus.VERIFIED) {
    throw new AppError(
      403,
      "BUSINESS_NOT_VERIFIED",
      `Business status is ${user.business.status}. Only VERIFIED businesses may access this endpoint.`,
    );
  }
  await next();
}

async function enforceDailyLookupQuota(c: Context<WorkerEnv>, next: Next) {
  const business = c.get("currentUser").business;
  if (!business) {
    throw new AppError(
      403,
      "BUSINESS_REQUIRED",
      "Verified business is required",
    );
  }

  const now = new Date();
  const dayStart = getUtcDayStart(now);
  const resetAt = getNextUtcDayStart(now);
  const limit = business.dailyLookupLimit;
  const usedToday = await auditLogRepository.reserveLookup(
    business.id,
    dayStart,
    limit,
  );
  const remaining = usedToday === null ? 0 : Math.max(0, limit - usedToday);

  c.header("X-RateLimit-Limit", String(limit));
  c.header("X-RateLimit-Remaining", String(remaining));
  c.header("X-RateLimit-Reset", resetAt.toISOString());

  if (usedToday === null) {
    throw new AppError(
      429,
      "DAILY_LOOKUP_QUOTA_EXCEEDED",
      `Daily lookup limit of ${limit} reached. Resets at ${resetAt.toISOString()}.`,
    );
  }

  await next();
}

// Validation Schemas
const registerBusinessSchema = z.object({
  name: z.string().trim().min(2).max(120),
  brnOrUrl: z.string().trim().max(255).optional().default(""),
  contactPhone: z.string().trim().min(7).max(30),
});

const updateBusinessSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  brnOrUrl: z.string().trim().max(255).optional(),
  contactPhone: z.string().trim().min(7).max(30).optional(),
});

const joinBusinessSchema = z.object({
  joinCode: z.string().trim().min(4).max(32),
});

const linkStaffSchema = z.object({
  email: z.string().trim().email(),
  name: z.string().trim().min(2).max(120).optional(),
});

const presignSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

const createReportSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(7).max(30),
  customerNic: z.string().trim().max(30).optional(),
  customerEmail: z.string().trim().email().max(160).optional(),
  addressLine1: z.string().trim().min(1).max(150),
  addressApartment: z.string().trim().max(100).optional(),
  addressStreet: z.string().trim().min(2).max(150),
  deliveryCity: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(2).max(30),
  reason: z.enum([
    RejectionReason.REFUSED_AT_DOORSTEP,
    RejectionReason.UNREACHABLE_FAKE_NUMBER,
    RejectionReason.REPEATEDLY_RESCHEDULED,
  ]),
});

const lookupSchema = z.object({
  phone: z.string().trim().min(7).max(30),
  nic: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(160).optional(),
  name: z.string().trim().max(120).optional(),
  address: z.string().trim().max(300).optional(),
});

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const updateBusinessStatusSchema = z.object({
  status: z.enum([
    BusinessStatus.VERIFIED,
    BusinessStatus.SUSPENDED,
    BusinessStatus.PENDING,
  ]),
  dailyLookupLimit: z.coerce.number().int().min(10).max(10000).optional(),
});

const updateReportStatusSchema = z.object({
  status: z.enum([
    ReportStatus.VERIFIED,
    ReportStatus.REJECTED,
    ReportStatus.RESOLVED,
  ]),
  adminNote: z.string().trim().max(500).optional(),
});

const createReasonSchema = z.object({
  label: z.string().trim().min(3).max(100),
  description: z.string().trim().max(250).optional(),
  weight: z.coerce.number().int().min(5).max(50).default(20),
});

const updateReasonSchema = z.object({
  label: z.string().trim().min(3).max(100).optional(),
  description: z.string().trim().max(250).optional(),
  weight: z.coerce.number().int().min(5).max(50).optional(),
  isActive: z.boolean().optional(),
});

// 4. API v1 Routes
const v1 = new Hono<WorkerEnv>();

v1.get("/health", (c) =>
  c.json({
    status: "ok",
    service: "badcustomer-backend",
    runtime: "cloudflare-workers",
    version: "v1",
    timestamp: new Date().toISOString(),
  }),
);

v1.get("/ready", async (c) => {
  if (
    env.NODE_ENV === "production" &&
    (!c.env.DATABASE_URL ||
      !c.env.PHONE_HASH_SECRET ||
      !c.env.CORS_ORIGIN ||
      !isClerkConfigured())
  ) {
    return c.json({ status: "unavailable" }, 503);
  }

  try {
    await Promise.all([
      prisma.incidentReport.findFirst({
        select: { shipmentReference: true, deliveryAttemptAt: true },
      }),
      prisma.dailyLookupQuota.findFirst({ select: { used: true } }),
    ]);
    return c.json({ status: "ready" });
  } catch {
    return c.json({ status: "unavailable" }, 503);
  }
});

v1.post("/webhooks/clerk", async (c) => {
  const rawBody = await c.req.text();
  const result = await webhookService.handleClerkWebhook(rawBody, {
    svixId: c.req.header("svix-id") ?? undefined,
    svixTimestamp: c.req.header("svix-timestamp") ?? undefined,
    svixSignature: c.req.header("svix-signature") ?? undefined,
  });
  return c.json({ received: true, ...result });
});

v1.get("/auth/me", requireAuth, (c) => {
  const user = c.get("currentUser");
  return c.json({
    user: {
      id: user.id,
      clerkUserId: user.clerkUserId,
      email: user.email,
      name: user.name,
      role: user.role,
      businessId: user.businessId,
      business: user.business,
      createdAt: user.createdAt,
    },
  });
});

// Business Onboarding & Team
v1.post("/businesses", requireAuth, async (c) => {
  const body = registerBusinessSchema.parse(await c.req.json());
  const business = await businessService.registerBusiness(
    c.get("currentUser"),
    body,
  );
  return c.json({ business }, 201);
});

v1.post("/businesses/join", requireAuth, async (c) => {
  const body = joinBusinessSchema.parse(await c.req.json());
  const business = await businessService.joinBusinessByCode(
    c.get("currentUser"),
    body,
  );
  return c.json({ business });
});

v1.get("/businesses/me", requireAuth, async (c) => {
  const business = await businessService.getMyBusiness(c.get("currentUser"));
  return c.json({ business });
});

v1.patch(
  "/businesses/me",
  requireAuth,
  requireRoles(UserRole.BUSINESS_OWNER, UserRole.SUPER_ADMIN),
  async (c) => {
    const body = updateBusinessSchema.parse(await c.req.json());
    const business = await businessService.updateMyBusiness(
      c.get("currentUser"),
      body,
    );
    return c.json({ business });
  },
);

v1.post(
  "/businesses/staff",
  requireAuth,
  requireRoles(UserRole.BUSINESS_OWNER, UserRole.SUPER_ADMIN),
  async (c) => {
    const body = linkStaffSchema.parse(await c.req.json());
    const staffMember = await businessService.linkStaffMember(
      c.get("currentUser"),
      body,
    );
    return c.json({ staffMember });
  },
);

v1.delete(
  "/businesses/staff/:userId",
  requireAuth,
  requireRoles(UserRole.BUSINESS_OWNER, UserRole.SUPER_ADMIN),
  async (c) => {
    const result = await businessService.removeStaffMember(
      c.get("currentUser"),
      c.req.param("userId") ?? "",
    );
    return c.json(result);
  },
);

// Presigned Proof Uploads (S3 / Cloudflare R2)
v1.post("/uploads/presign", requireAuth, requireVerifiedBusiness, async (c) => {
  const body = presignSchema.parse(await c.req.json());
  const result = await uploadService.createPresignedProofUpload(
    c.get("currentUser").businessId!,
    body.contentType,
  );
  return c.json(result);
});

// Incident Reports
v1.post("/reports", requireAuth, requireVerifiedBusiness, async (c) => {
  const body = createReportSchema.parse(await c.req.json());
  const report = await reportService.createIncidentReport(
    c.get("currentUser"),
    body,
  );
  return c.json({ report }, 201);
});

v1.get("/reports", requireAuth, requireVerifiedBusiness, async (c) => {
  const query = paginationQuerySchema
    .extend({ status: z.nativeEnum(ReportStatus).optional() })
    .parse(c.req.query());
  const result = await reportService.listBusinessReports(
    c.get("currentUser").businessId!,
    query,
  );
  return c.json(result);
});

// Risk Lookup & Quota
v1.post(
  "/lookup",
  requireAuth,
  requireVerifiedBusiness,
  enforceDailyLookupQuota,
  async (c) => {
    const body = lookupSchema.parse(await c.req.json());
    const result = await lookupService.lookupCustomerRisk(
      c.get("currentUser"),
      body,
    );
    return c.json(result);
  },
);

v1.get("/lookup/history", requireAuth, requireVerifiedBusiness, async (c) => {
  const business = c.get("currentUser").business!;
  const result = await lookupService.getQuotaAndHistory(
    business.id,
    business.dailyLookupLimit,
  );
  return c.json(result);
});

// Super Admin Routes
const admin = new Hono<WorkerEnv>();
admin.use("*", requireAuth, requireRoles(UserRole.SUPER_ADMIN));

admin.get("/overview", async (c) => {
  const overview = await adminService.getOverview();
  return c.json(overview);
});

admin.get("/businesses", async (c) => {
  const query = paginationQuerySchema
    .extend({ status: z.nativeEnum(BusinessStatus).optional() })
    .parse(c.req.query());
  const result = await adminService.listBusinesses(query);
  return c.json(result);
});

admin.patch("/businesses/:id/status", async (c) => {
  const body = updateBusinessStatusSchema.parse(await c.req.json());
  const business = await adminService.updateBusinessStatus(
    c.req.param("id") ?? "",
    body.status,
    body.dailyLookupLimit,
  );
  return c.json({ business });
});

admin.get("/reports", async (c) => {
  const query = paginationQuerySchema
    .extend({ status: z.nativeEnum(ReportStatus).optional() })
    .parse(c.req.query());
  const result = await adminService.listReports(query);
  return c.json(result);
});

admin.patch("/reports/:id/status", async (c) => {
  const body = updateReportStatusSchema.parse(await c.req.json());
  const result = await adminService.updateReportStatus(
    c.req.param("id") ?? "",
    body,
  );
  return c.json(result);
});

admin.get("/settings/reasons", async (c) => {
  const items = await adminService.listReportReasons();
  return c.json({ items });
});

admin.post("/settings/reasons", async (c) => {
  const body = createReasonSchema.parse(await c.req.json());
  const reason = await adminService.createReportReason(body);
  return c.json({ reason }, 201);
});

admin.patch("/settings/reasons/:id", async (c) => {
  const body = updateReasonSchema.parse(await c.req.json());
  const reason = await adminService.updateReportReason(
    c.req.param("id") ?? "",
    body,
  );
  return c.json({ reason });
});

admin.delete("/settings/reasons/:id", async (c) => {
  const result = await adminService.deleteReportReason(c.req.param("id") ?? "");
  return c.json(result);
});

v1.route("/admin", admin);
app.route("/api/v1", v1);

// 5. Global Error & 404 Handlers
app.notFound((c) =>
  c.json(
    {
      error: {
        code: "NOT_FOUND",
        message: `Route not found: ${c.req.method} ${c.req.path}`,
      },
    },
    404,
  ),
);

app.onError((err, c) => {
  if (err instanceof AppError) {
    return c.json(
      {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      },
      err.statusCode as 400,
    );
  }

  if (err instanceof ZodError) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          details: err.flatten().fieldErrors,
        },
      },
      400,
    );
  }

  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "P2002"
  ) {
    return c.json(
      {
        error: {
          code: "CONFLICT",
          message: "A record with these unique fields already exists",
        },
      },
      409,
    );
  }

  console.error("Unhandled Worker error:", err);
  return c.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message:
          env.NODE_ENV === "production"
            ? "An unexpected error occurred"
            : err instanceof Error
              ? err.message
              : "An unexpected error occurred",
      },
    },
    500,
  );
});

export default app;
