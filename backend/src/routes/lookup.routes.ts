import { Router } from "express";
import { z } from "zod";
import {
  getLookupHistory,
  lookupCustomerRisk,
} from "../controllers/lookup.controller";
import { requireAuth } from "../middlewares/auth.middleware";
import { enforceDailyLookupQuota } from "../middlewares/lookupQuota.middleware";
import { requireVerifiedBusiness } from "../middlewares/rbac.middleware";
import { validateRequest } from "../middlewares/validateRequest";

export const lookupRouter = Router();

const lookupSchema = z.object({
  phone: z.string().trim().min(7, "Phone number is required").max(30),
  nic: z.string().trim().max(30).optional(),
  email: z.string().trim().email("Provide a valid email address").max(160).optional(),
  name: z.string().trim().max(120).optional(),
  address: z.string().trim().max(300).optional(),
});

lookupRouter.post(
  "/",
  requireAuth,
  requireVerifiedBusiness,
  enforceDailyLookupQuota,
  validateRequest({ body: lookupSchema }),
  lookupCustomerRisk
);

lookupRouter.get(
  "/history",
  requireAuth,
  requireVerifiedBusiness,
  getLookupHistory
);
