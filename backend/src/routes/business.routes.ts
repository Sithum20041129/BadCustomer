import { UserRole } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import {
  getMyBusiness,
  joinBusinessByCode,
  linkStaffMember,
  registerBusiness,
  removeStaffMember,
  updateMyBusiness,
} from "../controllers/business.controller";
import { requireAuth } from "../middlewares/auth.middleware";
import { requireRoles } from "../middlewares/rbac.middleware";
import { validateRequest } from "../middlewares/validateRequest";

export const businessRouter = Router();

const registerBusinessSchema = z.object({
  name: z.string().trim().min(2, "Business name must be at least 2 characters").max(120),
  brnOrUrl: z
    .string()
    .trim()
    .min(3, "Provide a valid BRN or Storefront/Social URL")
    .max(255),
  contactPhone: z.string().trim().min(7, "Contact phone is required").max(30),
});

const updateBusinessSchema = z.object({
  name: z.string().trim().min(2, "Business name must be at least 2 characters").max(120).optional(),
  brnOrUrl: z
    .string()
    .trim()
    .min(3, "Provide a valid BRN or Storefront/Social URL")
    .max(255)
    .optional(),
  contactPhone: z.string().trim().min(7, "Contact phone is required").max(30).optional(),
});

const linkStaffSchema = z.object({
  email: z.string().trim().email("Valid staff email is required"),
  name: z.string().trim().min(2, "Staff name must be at least 2 characters").max(120).optional(),
});

const staffIdParamSchema = z.object({
  userId: z.string().trim().min(1),
});

const joinBusinessSchema = z.object({
  joinCode: z.string().trim().min(4, "Company join code is required").max(32),
});

businessRouter.post(
  "/",
  requireAuth,
  validateRequest({ body: registerBusinessSchema }),
  registerBusiness
);

businessRouter.post(
  "/join",
  requireAuth,
  validateRequest({ body: joinBusinessSchema }),
  joinBusinessByCode
);

businessRouter.get("/me", requireAuth, getMyBusiness);

businessRouter.patch(
  "/me",
  requireAuth,
  requireRoles(UserRole.BUSINESS_OWNER, UserRole.SUPER_ADMIN),
  validateRequest({ body: updateBusinessSchema }),
  updateMyBusiness
);

businessRouter.post(
  "/staff",
  requireAuth,
  requireRoles(UserRole.BUSINESS_OWNER, UserRole.SUPER_ADMIN),
  validateRequest({ body: linkStaffSchema }),
  linkStaffMember
);

businessRouter.delete(
  "/staff/:userId",
  requireAuth,
  requireRoles(UserRole.BUSINESS_OWNER, UserRole.SUPER_ADMIN),
  validateRequest({ params: staffIdParamSchema }),
  removeStaffMember
);
