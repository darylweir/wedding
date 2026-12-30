-- Usernames are now matched in lowercase. This fails if two usernames differ
-- only by case: rename one of them first, then re-run the migration.
UPDATE "RsvpGuest" SET "username" = lower("username") WHERE "username" <> lower("username");

-- CreateTable
CREATE TABLE "RateLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);
