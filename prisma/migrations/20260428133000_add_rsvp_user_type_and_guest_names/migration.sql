-- CreateEnum
CREATE TYPE "RsvpUserType" AS ENUM ('SINGLE', 'COUPLE', 'SINGLE_WITH_PLUS_ONE');

-- AlterTable
ALTER TABLE "RsvpGuest"
ADD COLUMN "primaryGuestName" TEXT,
ADD COLUMN "secondaryGuestName" TEXT,
ADD COLUMN "userType" "RsvpUserType";

UPDATE "RsvpGuest"
SET
  "userType" = 'SINGLE',
  "primaryGuestName" = "username"
WHERE "userType" IS NULL;

ALTER TABLE "RsvpGuest"
ALTER COLUMN "userType" SET NOT NULL,
ALTER COLUMN "primaryGuestName" SET NOT NULL;

