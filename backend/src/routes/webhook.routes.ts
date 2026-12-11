import express, { Router } from "express";
import { handleClerkWebhook } from "../controllers/webhook.controller";

export const webhookRouter = Router();

webhookRouter.post(
  "/clerk",
  express.raw({ type: "application/json" }),
  handleClerkWebhook
);
