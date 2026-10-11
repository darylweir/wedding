-- AlterEnum
ALTER TYPE "RoomOfferStatus" ADD VALUE 'ACCEPTED';

-- AlterTable
ALTER TABLE "RsvpGuest" ADD COLUMN     "wantsFridayNight" BOOLEAN,
ADD COLUMN     "wantsSaturdayNight" BOOLEAN,
ADD COLUMN     "wantsSundayNight" BOOLEAN;
