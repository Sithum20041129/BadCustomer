import { Router } from "express";
import { getHealth } from "../controllers/health.controller";
import { adminRouter } from "./admin.routes";
import { authRouter } from "./auth.routes";
import { businessRouter } from "./business.routes";
import { lookupRouter } from "./lookup.routes";
import { reportRouter } from "./report.routes";
import { uploadRouter } from "./upload.routes";
import { webhookRouter } from "./webhook.routes";

export const apiV1Router = Router();

apiV1Router.get("/health", getHealth);
apiV1Router.use("/webhooks", webhookRouter);
apiV1Router.use("/auth", authRouter);
apiV1Router.use("/businesses", businessRouter);
apiV1Router.use("/uploads", uploadRouter);
apiV1Router.use("/reports", reportRouter);
apiV1Router.use("/lookup", lookupRouter);
apiV1Router.use("/admin", adminRouter);
