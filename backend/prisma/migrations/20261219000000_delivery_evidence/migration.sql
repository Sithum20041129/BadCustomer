ALTER TABLE "IncidentReport"
  ADD COLUMN "shipmentReference" TEXT,
  ADD COLUMN "deliveryAttemptAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "IncidentReport_businessId_shipmentReference_key"
  ON "IncidentReport"("businessId", "shipmentReference");

CREATE TABLE "DailyLookupQuota" (
  "businessId" TEXT NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE,
  "dayStart" TIMESTAMP(3) NOT NULL,
  "used" INTEGER NOT NULL,
  PRIMARY KEY ("businessId", "dayStart")
);
