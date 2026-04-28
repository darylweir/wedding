-- AlterTable
ALTER TABLE "RsvpGuest" ADD COLUMN     "bringingChildren" BOOLEAN,
ADD COLUMN     "passwordHash" TEXT,
ADD COLUMN     "passwordSetAt" TIMESTAMP(3),
ADD COLUMN     "primaryAcceptanceStatus" "AcceptanceStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "respondedAt" TIMESTAMP(3),
ADD COLUMN     "secondaryAcceptanceStatus" "AcceptanceStatus";

-- CreateTable
CREATE TABLE "RsvpChild" (
    "id" TEXT NOT NULL,
    "rsvpGuestId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "age" INTEGER NOT NULL,
    "dietaryPreferences" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RsvpChild_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RsvpChild_rsvpGuestId_idx" ON "RsvpChild"("rsvpGuestId");

-- AddForeignKey
ALTER TABLE "RsvpChild" ADD CONSTRAINT "RsvpChild_rsvpGuestId_fkey" FOREIGN KEY ("rsvpGuestId") REFERENCES "RsvpGuest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
