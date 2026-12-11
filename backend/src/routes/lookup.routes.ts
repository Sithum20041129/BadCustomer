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
