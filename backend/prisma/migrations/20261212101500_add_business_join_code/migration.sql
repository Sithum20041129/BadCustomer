-- AlterTable
ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS "joinCode" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Business_joinCode_key" ON "Business"("joinCode");
