import { BusinessStatus, UserRole } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { AppError } from "./errorHandler";

/**
 * RBAC guard: ensures `req.currentUser.role` is one of the allowed roles.
 */
export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.currentUser;
    if (!user) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      next(
        new AppError(
          403,
          "FORBIDDEN",
          `Access denied. Required role: ${allowedRoles.join(" or ")}`
        )
      );
      return;
    }

    next();
  };
}

/**
 * Verification gate: ensures the authenticated user belongs to a VERIFIED business.
 * Blocks users with no business, PENDING businesses, or SUSPENDED businesses with 403 Forbidden.
 */
export function requireVerifiedBusiness(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const user = req.currentUser;
  if (!user) {
    next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
    return;
  }

  if (!user.business) {
    next(
      new AppError(
        403,
        "BUSINESS_REQUIRED",
        "You must register a business before accessing this resource"
      )
    );
    return;
  }

  if (user.business.status !== BusinessStatus.VERIFIED) {
    next(
      new AppError(
        403,
        "BUSINESS_NOT_VERIFIED",
        `Business status is ${user.business.status}. Only VERIFIED businesses may access this endpoint.`
      )
    );
    return;
  }

  next();
}
