-- DropIndex
DROP INDEX IF EXISTS "IncidentReport_businessId_customerProfileId_trackingNumber_key";

-- AlterTable
ALTER TABLE "IncidentReport"
DROP COLUMN IF EXISTS "courierName",
DROP COLUMN IF EXISTS "orderValue",
DROP COLUMN IF EXISTS "proofImageUrl",
DROP COLUMN IF EXISTS "trackingNumber",
ADD COLUMN IF NOT EXISTS "addressApartment" TEXT,
ADD COLUMN IF NOT EXISTS "addressLine1" TEXT,
ADD COLUMN IF NOT EXISTS "addressStreet" TEXT,
ADD COLUMN IF NOT EXISTS "customerEmail" TEXT,
ADD COLUMN IF NOT EXISTS "customerNic" TEXT,
ADD COLUMN IF NOT EXISTS "postalCode" TEXT;
