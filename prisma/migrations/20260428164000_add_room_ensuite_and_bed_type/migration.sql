ALTER TABLE "Room" ADD COLUMN "hasEnsuiteBathroom" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Room" ADD COLUMN "bedType" TEXT;
UPDATE "Room" SET "bedType" = 'Unspecified' WHERE "bedType" IS NULL;
ALTER TABLE "Room" ALTER COLUMN "bedType" SET NOT NULL;
