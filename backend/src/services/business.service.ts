import crypto from "crypto";
import { UserRole } from "@prisma/client";
import { AppError } from "../middlewares/errorHandler";
import { businessRepository } from "../repositories/business.repository";
import { userRepository } from "../repositories/user.repository";
import { AuthenticatedUser } from "../types/express";
import { normalizePhoneToE164 } from "../utils/phone";

export class BusinessService {
  async registerBusiness(
    user: AuthenticatedUser,
    input: {
      name: string;
      brnOrUrl: string;
      contactPhone: string;
    }
  ) {
    if (
      user.businessId &&
      user.role !== UserRole.BUSINESS_OWNER &&
      user.role !== UserRole.SUPER_ADMIN
    ) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only business managers can register an additional business"
      );
    }

    const normalizedContactPhone = normalizePhoneToE164(input.contactPhone);

    const business = await businessRepository.create({
      name: input.name.trim(),
      brnOrUrl: input.brnOrUrl.trim(),
      contactPhone: normalizedContactPhone,
    });

    // Attach to user if they don't have a business yet; otherwise keep their active shop linked
    if (!user.businessId) {
      const nextRole =
        user.role === UserRole.SUPER_ADMIN ? UserRole.SUPER_ADMIN : UserRole.BUSINESS_OWNER;
      await userRepository.attachToBusiness(user.id, business.id, nextRole);
    }

    return business;
  }

  async getMyBusiness(user: AuthenticatedUser) {
    if (!user.businessId || !user.business) {
      return null;
    }

    const staff = await userRepository.listByBusinessId(user.businessId);
    return {
      ...user.business,
      team: staff.map((member) => ({
        id: member.id,
        email: member.email,
        name: member.name,
        role: member.role,
        createdAt: member.createdAt,
      })),
    };
  }

  async updateMyBusiness(
    owner: AuthenticatedUser,
    input: {
      name?: string;
      brnOrUrl?: string;
      contactPhone?: string;
    }
  ) {
    if (!owner.businessId || !owner.business) {
      throw new AppError(403, "BUSINESS_REQUIRED", "No business linked to your account");
    }

    const updateData: { name?: string; brnOrUrl?: string; contactPhone?: string } = {};
    if (input.name !== undefined) {
      updateData.name = input.name.trim();
    }
    if (input.brnOrUrl !== undefined) {
      updateData.brnOrUrl = input.brnOrUrl.trim();
    }
    if (input.contactPhone !== undefined) {
      updateData.contactPhone = normalizePhoneToE164(input.contactPhone);
    }

    return businessRepository.updateDetails(owner.businessId, updateData);
  }

  async linkStaffMember(
    owner: AuthenticatedUser,
    input: { email: string; name?: string }
  ) {
    if (!owner.businessId || !owner.business) {
      throw new AppError(403, "BUSINESS_REQUIRED", "Register a business before adding staff");
    }

    if (owner.role !== UserRole.BUSINESS_OWNER && owner.role !== UserRole.SUPER_ADMIN) {
      throw new AppError(403, "FORBIDDEN", "Only business owners can onboard staff members");
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const targetUser = await userRepository.findByEmail(normalizedEmail);

    // If user doesn't exist yet, onboard/create them directly as BUSINESS_STAFF
    if (!targetUser) {
      const created = await userRepository.createStaffForBusiness({
        clerkUserId: `staff_${crypto.randomUUID()}`,
        email: normalizedEmail,
        name: input.name?.trim() || null,
        businessId: owner.businessId,
      });

      return {
        id: created.id,
        email: created.email,
        name: created.name,
        role: created.role,
        businessId: created.businessId,
      };
    }

    if (targetUser.role === UserRole.SUPER_ADMIN) {
      throw new AppError(400, "INVALID_TARGET_USER", "Cannot link a platform super admin");
    }

    if (targetUser.businessId && targetUser.businessId !== owner.businessId) {
      throw new AppError(
        409,
        "USER_ALREADY_ASSIGNED",
        "This user is already linked to another business"
      );
    }

    if (targetUser.id === owner.id) {
      throw new AppError(400, "INVALID_TARGET_USER", "You are already linked to this business");
    }

    const updated = await userRepository.attachToBusiness(
      targetUser.id,
      owner.businessId,
      UserRole.BUSINESS_STAFF
    );

    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role,
      businessId: updated.businessId,
    };
  }

  async removeStaffMember(owner: AuthenticatedUser, staffUserId: string) {
    if (!owner.businessId || !owner.business) {
      throw new AppError(403, "BUSINESS_REQUIRED", "No business linked to your account");
    }

    if (owner.id === staffUserId) {
      throw new AppError(400, "INVALID_OPERATION", "You cannot remove yourself from the business");
    }

    const target = await userRepository.findById(staffUserId);
    if (!target || target.businessId !== owner.businessId) {
      throw new AppError(404, "STAFF_NOT_FOUND", "Staff member not found in your business");
    }

    if (target.role !== UserRole.BUSINESS_STAFF) {
      throw new AppError(400, "INVALID_OPERATION", "Only staff members can be removed");
    }

    await userRepository.detachFromBusiness(staffUserId);
    return { removed: true, id: staffUserId };
  }
}

export const businessService = new BusinessService();
