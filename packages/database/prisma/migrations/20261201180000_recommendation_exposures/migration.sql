CREATE TABLE "RecommendationExposure" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "matchScore" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clickedAt" TIMESTAMP(3),
    CONSTRAINT "RecommendationExposure_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RecommendationExposure_batchId_listingId_key"
    ON "RecommendationExposure"("batchId", "listingId");
CREATE INDEX "RecommendationExposure_createdAt_idx"
    ON "RecommendationExposure"("createdAt");
CREATE INDEX "RecommendationExposure_batchId_position_idx"
    ON "RecommendationExposure"("batchId", "position");
CREATE INDEX "RecommendationExposure_userId_listingId_createdAt_idx"
    ON "RecommendationExposure"("userId", "listingId", "createdAt");
CREATE INDEX "RecommendationExposure_listingId_createdAt_idx"
    ON "RecommendationExposure"("listingId", "createdAt");

ALTER TABLE "RecommendationExposure"
    ADD CONSTRAINT "RecommendationExposure_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecommendationExposure"
    ADD CONSTRAINT "RecommendationExposure_listingId_fkey"
    FOREIGN KEY ("listingId") REFERENCES "Listing"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
