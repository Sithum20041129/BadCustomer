import cors from "cors";
import express, { Request } from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { createClerkAuthMiddleware } from "./middlewares/auth.middleware";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler";
import { apiRateLimiter } from "./middlewares/lookupQuota.middleware";
import { apiV1Router } from "./routes";

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
    })
  );

  // Preserve rawBody for Svix webhook signature verification
  app.use(
    express.json({
      limit: "2mb",
      verify: (req, _res, buf) => {
        (req as Request).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));

  app.use(createClerkAuthMiddleware());
  app.use("/api/v1", apiRateLimiter, apiV1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
