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
   * Syncs a Clerk user into PostgreSQL using transaction-free single queries
   * (compatible with Neon HTTP mode on Cloudflare Workers).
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
      await prisma.user.update({
        where: { id: existingByClerkId.id },
        data: {
          email: normalizedEmail,
          ...(params.name !== undefined ? { name: params.name } : {}),
          ...(shouldBeSuperAdmin ? { role: UserRole.SUPER_ADMIN } : {}),
        },
      });
      return (await this.findById(existingByClerkId.id))!;
    }

    const existingByEmail = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingByEmail) {
      await prisma.user.update({
        where: { id: existingByEmail.id },
        data: {
          clerkUserId: params.clerkUserId,
          ...(params.name ? { name: params.name } : {}),
          ...(shouldBeSuperAdmin ? { role: UserRole.SUPER_ADMIN } : {}),
        },
      });
      return (await this.findById(existingByEmail.id))!;
    }

    try {
      const created = await prisma.user.create({
        data: {
          clerkUserId: params.clerkUserId,
          email: normalizedEmail,
          name: params.name ?? null,
          role: shouldBeSuperAdmin ? UserRole.SUPER_ADMIN : UserRole.BUSINESS_OWNER,
        },
      });
      return { ...created, business: null };
    } catch (err) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: string }).code === "P2002"
      ) {
        const raced =
          (await this.findByClerkUserId(params.clerkUserId)) ??
          (await this.findByEmail(normalizedEmail));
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
    await prisma.user.update({
      where: { id: userId },
      data: { businessId, role },
    });
    return (await this.findById(userId))!;
  }

  async createStaffForBusiness(params: {
    clerkUserId: string;
    email: string;
    name?: string | null;
    businessId: string;
  }): Promise<AuthenticatedUser> {
    const created = await prisma.user.create({
      data: {
        clerkUserId: params.clerkUserId,
        email: params.email.toLowerCase(),
        name: params.name ?? null,
        role: UserRole.BUSINESS_STAFF,
        businessId: params.businessId,
      },
    });
    return (await this.findById(created.id))!;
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
