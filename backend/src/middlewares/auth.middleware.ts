import { clerkClient, clerkMiddleware, getAuth } from "@clerk/express";
import { NextFunction, Request, RequestHandler, Response } from "express";
import { env } from "../config/env";
import { userRepository } from "../repositories/user.repository";
import { AppError } from "./errorHandler";

export function isClerkConfigured(): boolean {
  return Boolean(
    env.CLERK_SECRET_KEY &&
      env.CLERK_PUBLISHABLE_KEY &&
      !env.CLERK_SECRET_KEY.includes("replace_me") &&
      !env.CLERK_PUBLISHABLE_KEY.includes("replace_me")
  );
}

export function createClerkAuthMiddleware(): RequestHandler {
  if (isClerkConfigured()) {
    return clerkMiddleware();
  }
  return (_req, _res, next) => next();
}

/**
 * Verifies the Clerk session JWT and attaches the synced PostgreSQL User
 * (with their linked Business) to `req.currentUser`.
 * Lazy-syncs the user from Clerk on first authenticated request if webhook sync hasn't run yet.
 */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let clerkUserId: string | null = null;

    if (isClerkConfigured()) {
      const auth = getAuth(req);
      clerkUserId = auth.userId ?? null;
    } else if (env.NODE_ENV !== "production") {
      // Development/test fallback when Clerk credentials are not yet configured
      const devHeader = req.header("x-dev-clerk-user-id");
      if (devHeader && devHeader.trim().length > 0) {
        clerkUserId = devHeader.trim();
      }
    }

    if (!clerkUserId) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    let user = await userRepository.findByClerkUserId(clerkUserId);

    // Lazy-sync user into PostgreSQL if not yet synced via Clerk webhook
    if (!user) {
      if (isClerkConfigured()) {
        const clerkUser = await clerkClient.users.getUser(clerkUserId);
        const primaryEmail =
          clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId)
            ?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;

        if (!primaryEmail) {
          throw new AppError(400, "MISSING_EMAIL", "Clerk user has no email address");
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
          req.header("x-dev-user-email")?.trim() || `${clerkUserId}@dev.local`;
        const devName = req.header("x-dev-user-name")?.trim() || "Dev User";
        user = await userRepository.upsertFromClerk({
          clerkUserId,
          email: devEmail,
          name: devName,
        });
      }
    }

    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Unable to resolve authenticated user");
    }

    req.currentUser = user;
    next();
  } catch (error) {
    next(error);
  }
}
