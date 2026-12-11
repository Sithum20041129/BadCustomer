import express, { Router } from "express";
import { z } from "zod";
import {
  createPresignedUpload,
  getLocalMockFile,
  uploadLocalMockFile,
} from "../controllers/upload.controller";
import { requireAuth } from "../middlewares/auth.middleware";
import { requireVerifiedBusiness } from "../middlewares/rbac.middleware";
import { validateRequest } from "../middlewares/validateRequest";

export const uploadRouter = Router();

const presignSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

uploadRouter.post(
  "/presign",
  requireAuth,
  requireVerifiedBusiness,
  validateRequest({ body: presignSchema }),
  createPresignedUpload
);

// Development local mock storage endpoints (active only when STORAGE_PROVIDER=local)
uploadRouter.put(
  "/local/:key",
  express.raw({ type: ["image/jpeg", "image/png", "image/webp", "application/octet-stream"], limit: "5mb" }),
  uploadLocalMockFile
);

uploadRouter.get("/local/:key", getLocalMockFile);
