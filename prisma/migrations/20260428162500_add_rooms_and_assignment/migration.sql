-- CreateEnum
CREATE TYPE "RoomOfferStatus" AS ENUM ('NONE', 'OFFERED', 'REJECTED');

-- AlterTable
ALTER TABLE "RsvpGuest" ADD COLUMN     "lastRejectedRoomId" TEXT,
ADD COLUMN     "roomId" TEXT,
ADD COLUMN     "roomOfferStatus" "RoomOfferStatus" NOT NULL DEFAULT 'NONE';

-- CreateTable
CREATE TABLE "Room" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "floor" INTEGER NOT NULL,
    "allowsCampBedsForChildren" BOOLEAN NOT NULL DEFAULT false,
    "assignmentLimit" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Room_name_key" ON "Room"("name");

-- CreateIndex
CREATE INDEX "RsvpGuest_roomId_idx" ON "RsvpGuest"("roomId");

-- AddForeignKey
ALTER TABLE "RsvpGuest" ADD CONSTRAINT "RsvpGuest_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RsvpGuest" ADD CONSTRAINT "RsvpGuest_lastRejectedRoomId_fkey" FOREIGN KEY ("lastRejectedRoomId") REFERENCES "Room"("id") ON DELETE SET NULL ON UPDATE CASCADE;

