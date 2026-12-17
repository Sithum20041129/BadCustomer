import { User, UserRole } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../config/prisma";
import { AuthenticatedUser } from "../types/express";

function isSuperAdminEmail(email: string): boolean {
  if (!env.SUPER_ADMIN_EMAILS) return false;
  const list = env.SUPER_ADMIN_EMAILS.split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

export class UserRepository {
  async findByClerkUserId(clerkUserId: string): Promise<AuthenticatedUser | null> {
    return prisma.user.findUnique({
      where: { clerkUserId },
      include: { business: true },
    });
  }

  async findById(id: string): Promise<AuthenticatedUser | null> {
    return prisma.user.findUnique({
      where: { id },
      include: { business: true },
    });
  }

  async findByEmail(email: string): Promise<AuthenticatedUser | null> {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { business: true },
    });
  }

  /**
   * Syncs a Clerk user into PostgreSQL.
   * - If a user already exists with `clerkUserId`, updates email/name (and elevates to SUPER_ADMIN if listed).
   * - If a pre-onboarded staff member or seeded user exists with the same `email`, links their `clerkUserId`
   *   so they keep their assigned role and business without a unique-email conflict.
   */
  async upsertFromClerk(params: {
    clerkUserId: string;
    email: string;
    name?: string | null;
  }): Promise<AuthenticatedUser> {
    const normalizedEmail = params.email.toLowerCase();
    const shouldBeSuperAdmin = isSuperAdminEmail(normalizedEmail);

    const existingByClerkId = await prisma.user.findUnique({
      where: { clerkUserId: params.clerkUserId },
    });

    if (existingByClerkId) {
      return prisma.user.update({
        where: { id: existingByClerkId.id },
        data: {
          email: normalizedEmail,
          ...(params.name !== undefined ? { name: params.name } : {}),
          ...(shouldBeSuperAdmin ? { role: UserRole.SUPER_ADMIN } : {}),
        },
        include: { business: true },
      });
    }

    const existingByEmail = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingByEmail) {
      return prisma.user.update({
        where: { id: existingByEmail.id },
        data: {
          clerkUserId: params.clerkUserId,
          ...(params.name ? { name: params.name } : {}),
          ...(shouldBeSuperAdmin ? { role: UserRole.SUPER_ADMIN } : {}),
        },
        include: { business: true },
      });
    }

    try {
      return await prisma.user.create({
        data: {
          clerkUserId: params.clerkUserId,
          email: normalizedEmail,
          name: params.name ?? null,
          role: shouldBeSuperAdmin ? UserRole.SUPER_ADMIN : UserRole.BUSINESS_OWNER,
        },
        include: { business: true },
      });
    } catch (err) {
      // Handle concurrent first-request race condition (e.g., /auth/me + /businesses/me firing simultaneously)
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: string }).code === "P2002"
      ) {
        const raced =
          (await prisma.user.findUnique({
            where: { clerkUserId: params.clerkUserId },
            include: { business: true },
          })) ??
          (await prisma.user.findUnique({
            where: { email: normalizedEmail },
            include: { business: true },
          }));
        if (raced) return raced;
      }
      throw err;
    }
  }

  async attachToBusiness(
    userId: string,
    businessId: string,
    role: UserRole
  ): Promise<AuthenticatedUser> {
    return prisma.user.update({
      where: { id: userId },
      data: { businessId, role },
      include: { business: true },
    });
  }

  async createStaffForBusiness(params: {
    clerkUserId: string;
    email: string;
    name?: string | null;
    businessId: string;
  }): Promise<AuthenticatedUser> {
    return prisma.user.create({
      data: {
        clerkUserId: params.clerkUserId,
        email: params.email.toLowerCase(),
        name: params.name ?? null,
        role: UserRole.BUSINESS_STAFF,
        businessId: params.businessId,
      },
      include: { business: true },
    });
  }

  async detachFromBusiness(userId: string): Promise<User> {
    return prisma.user.update({
      where: { id: userId },
      data: { businessId: null },
    });
  }

  async listByBusinessId(businessId: string): Promise<User[]> {
    return prisma.user.findMany({
      where: { businessId },
      orderBy: { createdAt: "asc" },
    });
  }
}

export const userRepository = new UserRepository();
