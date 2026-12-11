import { Webhook } from "svix";
import { env } from "../config/env";
import { AppError } from "../middlewares/errorHandler";
import { userRepository } from "../repositories/user.repository";

interface ClerkWebhookEmail {
  id: string;
  email_address: string;
}

interface ClerkUserEventData {
  id: string;
  primary_email_address_id?: string | null;
  email_addresses?: ClerkWebhookEmail[];
  first_name?: string | null;
  last_name?: string | null;
}

interface ClerkWebhookEvent {
  type: string;
  data: ClerkUserEventData;
}

export class WebhookService {
  async handleClerkWebhook(
    rawBody: string,
    headers: {
      svixId?: string;
      svixTimestamp?: string;
      svixSignature?: string;
    }
  ): Promise<{ handled: boolean; eventType: string }> {
    if (!env.CLERK_WEBHOOK_SECRET || env.CLERK_WEBHOOK_SECRET.includes("replace_me")) {
      throw new AppError(
        500,
        "WEBHOOK_SECRET_NOT_CONFIGURED",
        "CLERK_WEBHOOK_SECRET is not configured"
      );
    }

    if (!headers.svixId || !headers.svixTimestamp || !headers.svixSignature) {
      throw new AppError(400, "MISSING_SVIX_HEADERS", "Missing required Svix webhook headers");
    }

    const wh = new Webhook(env.CLERK_WEBHOOK_SECRET);
    let event: ClerkWebhookEvent;

    try {
      event = wh.verify(rawBody, {
        "svix-id": headers.svixId,
        "svix-timestamp": headers.svixTimestamp,
        "svix-signature": headers.svixSignature,
      }) as ClerkWebhookEvent;
    } catch {
      throw new AppError(400, "INVALID_WEBHOOK_SIGNATURE", "Invalid Clerk webhook signature");
    }

    if (event.type === "user.created" || event.type === "user.updated") {
      const data = event.data;
      const email =
        data.email_addresses?.find((e) => e.id === data.primary_email_address_id)
          ?.email_address ?? data.email_addresses?.[0]?.email_address;

      if (!email) {
        throw new AppError(400, "MISSING_EMAIL", "Clerk webhook payload missing email address");
      }

      const fullName = [data.first_name, data.last_name].filter(Boolean).join(" ").trim();

      await userRepository.upsertFromClerk({
        clerkUserId: data.id,
        email,
        name: fullName || null,
      });

      return { handled: true, eventType: event.type };
    }

    return { handled: false, eventType: event.type };
  }
}

export const webhookService = new WebhookService();
