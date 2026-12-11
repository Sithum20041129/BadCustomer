import { BusinessStatus, ReportStatus, UserRole } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import {
  createAdminReportReason,
  deleteAdminReportReason,
  getAdminOverview,
  listAdminBusinesses,
  listAdminReportReasons,
  listAdminReports,
  updateAdminBusinessStatus,
  updateAdminReportReason,
  updateAdminReportStatus,
} from "../controllers/admin.controller";
import { requireAuth } from "../middlewares/auth.middleware";
import { requireRoles } from "../middlewares/rbac.middleware";
import { validateRequest } from "../middlewares/validateRequest";

export const adminRouter = Router();

const listBusinessesQuerySchema = z.object({
  status: z.nativeEnum(BusinessStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const updateBusinessStatusSchema = z.object({
  status: z.enum([BusinessStatus.VERIFIED, BusinessStatus.SUSPENDED, BusinessStatus.PENDING]),
  dailyLookupLimit: z.coerce.number().int().min(10).max(10000).optional(),
});

const listReportsQuerySchema = z.object({
  status: z.nativeEnum(ReportStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const updateReportStatusSchema = z.object({
  status: z.enum([ReportStatus.VERIFIED, ReportStatus.REJECTED, ReportStatus.RESOLVED]),
  adminNote: z.string().trim().max(500).optional(),
});

const createReasonSchema = z.object({
  label: z.string().trim().min(3, "Reason label must be at least 3 characters").max(100),
  description: z.string().trim().max(250).optional(),
  weight: z.coerce.number().int().min(5).max(50).default(20),
});

const updateReasonSchema = z.object({
  label: z.string().trim().min(3).max(100).optional(),
  description: z.string().trim().max(250).optional(),
  weight: z.coerce.number().int().min(5).max(50).optional(),
  isActive: z.boolean().optional(),
});

const idParamSchema = z.object({
  id: z.string().trim().min(1),
});

adminRouter.use(requireAuth, requireRoles(UserRole.SUPER_ADMIN));

adminRouter.get("/overview", getAdminOverview);

adminRouter.get(
  "/businesses",
  validateRequest({ query: listBusinessesQuerySchema }),
  listAdminBusinesses
);

adminRouter.patch(
  "/businesses/:id/status",
  validateRequest({ params: idParamSchema, body: updateBusinessStatusSchema }),
  updateAdminBusinessStatus
);

adminRouter.get(
  "/reports",
  validateRequest({ query: listReportsQuerySchema }),
  listAdminReports
);

adminRouter.patch(
  "/reports/:id/status",
  validateRequest({ params: idParamSchema, body: updateReportStatusSchema }),
  updateAdminReportStatus
);

adminRouter.get("/settings/reasons", listAdminReportReasons);

adminRouter.post(
  "/settings/reasons",
  validateRequest({ body: createReasonSchema }),
  createAdminReportReason
);

adminRouter.patch(
  "/settings/reasons/:id",
  validateRequest({ params: idParamSchema, body: updateReasonSchema }),
  updateAdminReportReason
);

adminRouter.delete(
  "/settings/reasons/:id",
  validateRequest({ params: idParamSchema }),
  deleteAdminReportReason
);
