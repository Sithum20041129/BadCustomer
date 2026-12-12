import { BusinessStatus, UserRole } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { AppError } from "../src/middlewares/errorHandler";
import { enforceDailyLookupQuota } from "../src/middlewares/lookupQuota.middleware";
import { requireRoles, requireVerifiedBusiness } from "../src/middlewares/rbac.middleware";
import { auditLogRepository } from "../src/repositories/auditLog.repository";
import { AuthenticatedUser } from "../src/types/express";

function buildMockUser(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "usr_1",
    clerkUserId: "clerk_1",
    email: "owner@test.lk",
    name: "Test Owner",
    role: UserRole.BUSINESS_OWNER,
    businessId: "biz_1",
    createdAt: new Date(),
    business: {
      id: "biz_1",
      name: "Test Store",
      brnOrUrl: "PV001",
      contactPhone: "+94771234567",
      joinCode: "COD-TEST01",
      status: BusinessStatus.VERIFIED,
      dailyLookupLimit: 100,
      createdAt: new Date(),
    },
    ...overrides,
  };
}

describe("RBAC & Verification Gate middlewares", () => {
  it("allows VERIFIED business through requireVerifiedBusiness", () => {
    const req = { currentUser: buildMockUser() } as Request;
    const next = vi.fn();

    requireVerifiedBusiness(req, {} as Response, next as NextFunction);

    expect(next).toHaveBeenCalledWith();
  });

  it("blocks PENDING and SUSPENDED businesses with 403 Forbidden", () => {
    for (const status of [BusinessStatus.PENDING, BusinessStatus.SUSPENDED]) {
      const req = {
        currentUser: buildMockUser({
          business: {
            id: "biz_1",
            name: "Pending Store",
            brnOrUrl: "PV001",
            contactPhone: "+94771234567",
            joinCode: "COD-TEST02",
            status,
            dailyLookupLimit: 100,
            createdAt: new Date(),
          },
        }),
      } as Request;
      const next = vi.fn();

      requireVerifiedBusiness(req, {} as Response, next as NextFunction);

      expect(next).toHaveBeenCalledTimes(1);
      const err = next.mock.calls[0][0];
      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(403);
      expect(err.code).toBe("BUSINESS_NOT_VERIFIED");
    }
  });

  it("enforces requireRoles for SUPER_ADMIN endpoints", () => {
    const guard = requireRoles(UserRole.SUPER_ADMIN);

    const ownerReq = { currentUser: buildMockUser({ role: UserRole.BUSINESS_OWNER }) } as Request;
    const ownerNext = vi.fn();
    guard(ownerReq, {} as Response, ownerNext as NextFunction);
    expect(ownerNext.mock.calls[0][0]).toBeInstanceOf(AppError);
    expect(ownerNext.mock.calls[0][0].statusCode).toBe(403);

    const adminReq = { currentUser: buildMockUser({ role: UserRole.SUPER_ADMIN }) } as Request;
    const adminNext = vi.fn();
    guard(adminReq, {} as Response, adminNext as NextFunction);
    expect(adminNext).toHaveBeenCalledWith();
  });
});

describe("enforceDailyLookupQuota middleware", () => {
  it("allows requests under quota and sets rate-limit headers", async () => {
    vi.spyOn(auditLogRepository, "countLookupsSince").mockResolvedValueOnce(10);

    const headers: Record<string, string> = {};
    const req = { currentUser: buildMockUser() } as Request;
    const res = {
      setHeader: (k: string, v: string) => {
        headers[k] = v;
      },
    } as unknown as Response;
    const next = vi.fn();

    await enforceDailyLookupQuota(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledWith();
    expect(headers["X-RateLimit-Limit"]).toBe("100");
    expect(headers["X-RateLimit-Remaining"]).toBe("90");
  });

  it("returns 429 Too Many Requests when daily lookup quota is exceeded", async () => {
    vi.spyOn(auditLogRepository, "countLookupsSince").mockResolvedValueOnce(100);

    const req = { currentUser: buildMockUser() } as Request;
    const res = { setHeader: vi.fn() } as unknown as Response;
    const next = vi.fn();

    await enforceDailyLookupQuota(req, res, next as NextFunction);

    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(429);
    expect(err.code).toBe("DAILY_LOOKUP_QUOTA_EXCEEDED");
  });
});
