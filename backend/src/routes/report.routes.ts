import { RejectionReason, ReportStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import {
  createIncidentReport,
  listBusinessReports,
} from "../controllers/report.controller";
import { requireAuth } from "../middlewares/auth.middleware";
import { requireVerifiedBusiness } from "../middlewares/rbac.middleware";
import { validateRequest } from "../middlewares/validateRequest";

export const reportRouter = Router();

const createReportSchema = z.object({
  customerPhone: z.string().trim().min(7, "Customer phone number is required").max(30),
  customerName: z.string().trim().max(120).optional(),
  deliveryCity: z.string().trim().min(2, "City / Delivery Area is required").max(100),
  courierName: z.string().trim().min(2, "Courier partner name is required").max(80),
  trackingNumber: z.string().trim().min(3, "Tracking number is required").max(80),
  orderValue: z.coerce.number().positive("Order value must be greater than 0"),
  reason: z.nativeEnum(RejectionReason),
  proofImageUrl: z.string().trim().url("Valid proof image URL is required"),
});

const listReportsQuerySchema = z.object({
  status: z.nativeEnum(ReportStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

reportRouter.post(
  "/",
  requireAuth,
  requireVerifiedBusiness,
  validateRequest({ body: createReportSchema }),
  createIncidentReport
);

reportRouter.get(
  "/",
  requireAuth,
  requireVerifiedBusiness,
  validateRequest({ query: listReportsQuerySchema }),
  listBusinessReports
);
