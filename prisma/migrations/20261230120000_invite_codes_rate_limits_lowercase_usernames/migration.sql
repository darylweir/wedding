-- Usernames are now matched in lowercase. This fails if two usernames differ
-- only by case: rename one of them first, then re-run the migration.
UPDATE "RsvpGuest" SET "username" = lower("username") WHERE "username" <> lower("username");

-- Every guest needs an invite code to set a password. Existing guests get a random one.
ALTER TABLE "RsvpGuest" ADD COLUMN "inviteCode" TEXT;
UPDATE "RsvpGuest"
SET "inviteCode" = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
ALTER TABLE "RsvpGuest" ALTER COLUMN "inviteCode" SET NOT NULL;

-- CreateTable
CREATE TABLE "RateLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);
