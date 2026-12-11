import { NextFunction, Request, Response } from "express";
import { webhookService } from "../services/webhook.service";

export async function handleClerkWebhook(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawBody =
      req.rawBody?.toString("utf8") ??
      (Buffer.isBuffer(req.body) ? req.body.toString("utf8") : JSON.stringify(req.body));

    const result = await webhookService.handleClerkWebhook(rawBody, {
      svixId: req.header("svix-id") ?? undefined,
      svixTimestamp: req.header("svix-timestamp") ?? undefined,
      svixSignature: req.header("svix-signature") ?? undefined,
    });

    res.status(200).json({ received: true, ...result });
  } catch (error) {
    next(error);
  }
}
