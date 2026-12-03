ALTER TABLE "Property"
ADD COLUMN "nearbyLandmarks" JSONB;

ALTER TABLE "Listing"
ADD COLUMN "nearbyLandmarks" JSONB NOT NULL DEFAULT '[]'::jsonb;