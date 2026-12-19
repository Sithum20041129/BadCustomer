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
  customerName: z.string().trim().min(2, "Customer name is required").max(120),
  customerPhone: z.string().trim().min(7, "Customer phone number is required").max(30),
  shipmentReference: z.string().trim().min(3).max(120),
  deliveryAttemptAt: z.string().datetime().refine((value) => Date.parse(value) <= Date.now(), "Delivery attempt cannot be in the future"),
  customerNic: z.string().trim().max(30).optional(),
  customerEmail: z
    .string()
    .trim()
    .email("Provide a valid email address")
    .max(160)
    .optional(),
  addressLine1: z
    .string()
    .trim()
    .min(1, "House / building number or name is required")
    .max(150),
  addressApartment: z.string().trim().max(100).optional(),
  addressStreet: z.string().trim().min(2, "Street name is required").max(150),
  deliveryCity: z.string().trim().min(2, "City is required").max(100),
  postalCode: z.string().trim().min(2, "Postal code is required").max(30),
  reason: z.enum([
    RejectionReason.REFUSED_AT_DOORSTEP,
    RejectionReason.UNREACHABLE_FAKE_NUMBER,
    RejectionReason.REPEATEDLY_RESCHEDULED,
  ]),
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
