-- CreateEnum
CREATE TYPE "DietaryRequirement" AS ENUM ('VEGETARIAN', 'VEGAN', 'GLUTEN_FREE', 'LACTOSE_INTOLERANT');

-- AlterTable
ALTER TABLE "RsvpGuest" ADD COLUMN     "dietaryAnswered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "primaryDietary" "DietaryRequirement"[] DEFAULT ARRAY[]::"DietaryRequirement"[],
ADD COLUMN     "primaryDietaryNotes" TEXT,
ADD COLUMN     "secondaryDietary" "DietaryRequirement"[] DEFAULT ARRAY[]::"DietaryRequirement"[],
ADD COLUMN     "secondaryDietaryNotes" TEXT;

-- AlterTable
ALTER TABLE "RsvpChild" ADD COLUMN     "dietary" "DietaryRequirement"[] DEFAULT ARRAY[]::"DietaryRequirement"[],
ADD COLUMN     "needsMeal" BOOLEAN;

