-- AlterEnum
ALTER TYPE "RsvpUserType" ADD VALUE 'THREE_ADULTS';

-- AlterTable
ALTER TABLE "RsvpGuest" ADD COLUMN     "tertiaryAcceptanceStatus" "AcceptanceStatus",
ADD COLUMN     "tertiaryDietary" "DietaryRequirement"[] DEFAULT ARRAY[]::"DietaryRequirement"[],
ADD COLUMN     "tertiaryDietaryNotes" TEXT,
ADD COLUMN     "tertiaryGuestName" TEXT;
