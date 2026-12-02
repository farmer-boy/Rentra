CREATE TABLE "ListingSearchHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "query" TEXT,
    "city" TEXT,
    "country" TEXT,
    "province" TEXT,
    "area" TEXT,
    "blockSector" TEXT,
    "minRent" INTEGER,
    "maxRent" INTEGER,
    "propertyType" "PropertyType",
    "bedrooms" INTEGER,
    "furnishedStatus" "FurnishedStatus",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ListingSearchHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ListingSearchHistory_userId_createdAt_idx"
    ON "ListingSearchHistory"("userId", "createdAt");

CREATE INDEX "ListingSearchHistory_city_area_createdAt_idx"
    ON "ListingSearchHistory"("city", "area", "createdAt");

ALTER TABLE "ListingSearchHistory"
    ADD CONSTRAINT "ListingSearchHistory_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
