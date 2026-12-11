import { User, UserRole } from "@prisma/client";
import { prisma } from "../config/prisma";
import { AuthenticatedUser } from "../types/express";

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

  async upsertFromClerk(params: {
    clerkUserId: string;
    email: string;
    name?: string | null;
  }): Promise<AuthenticatedUser> {
    const normalizedEmail = params.email.toLowerCase();
    return prisma.user.upsert({
      where: { clerkUserId: params.clerkUserId },
      create: {
        clerkUserId: params.clerkUserId,
        email: normalizedEmail,
        name: params.name ?? null,
      },
      update: {
        email: normalizedEmail,
        ...(params.name !== undefined ? { name: params.name } : {}),
      },
      include: { business: true },
    });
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
