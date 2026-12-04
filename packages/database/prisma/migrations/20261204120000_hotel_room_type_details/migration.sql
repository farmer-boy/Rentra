-- Add resort as a supported property type backed by the existing hotel room inventory.
ALTER TYPE "PropertyType" ADD VALUE IF NOT EXISTS 'RESORT';

-- Property-level hotel information.
ALTER TABLE "Hotel"
  ADD COLUMN "totalFloors" INTEGER,
  ADD COLUMN "facilities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Descriptive fields for each independently priced room type.
ALTER TABLE "RoomType"
  ADD COLUMN "bedType" TEXT NOT NULL DEFAULT 'DOUBLE',
  ADD COLUMN "category" TEXT NOT NULL DEFAULT 'STANDARD',
  ADD COLUMN "attachedBathroom" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "floors" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "mealPlan" TEXT NOT NULL DEFAULT 'ROOM_ONLY';
