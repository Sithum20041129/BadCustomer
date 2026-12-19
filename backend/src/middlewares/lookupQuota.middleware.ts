import { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { auditLogRepository } from "../repositories/auditLog.repository";
import { getNextUtcDayStart, getUtcDayStart } from "../utils/date";
import { AppError } from "./errorHandler";

export { getNextUtcDayStart, getUtcDayStart };

/**
 * General IP-based rate limiter for API abuse protection.
 */
export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many requests from this IP. Please slow down.",
    },
  },
});

/**
 * Enforces the per-business daily lookup quota (default: 100/day) backed by an atomic daily reservation.
 * Returns 429 Too Many Requests when the business has exhausted its daily allowance.
 */
export async function enforceDailyLookupQuota(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const business = req.currentUser?.business;
    if (!business) {
      throw new AppError(403, "BUSINESS_REQUIRED", "Verified business is required");
    }

    const now = new Date();
    const dayStart = getUtcDayStart(now);
    const resetAt = getNextUtcDayStart(now);

    const limit = business.dailyLookupLimit;
    const usedToday = await auditLogRepository.reserveLookup(business.id, dayStart, limit);
    const remaining = usedToday === null ? 0 : Math.max(0, limit - usedToday);

    res.setHeader("X-RateLimit-Limit", String(limit));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", resetAt.toISOString());

    if (usedToday === null) {
      throw new AppError(
        429,
        "DAILY_LOOKUP_QUOTA_EXCEEDED",
        `Daily lookup limit of ${limit} reached. Resets at ${resetAt.toISOString()}.`
      );
    }

    next();
  } catch (error) {
    next(error);
  }
}
