CREATE TYPE "RecommendationFeedbackType" AS ENUM ('INTERESTED', 'NOT_INTERESTED');

CREATE TABLE "RecommendationFeedback" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "type" "RecommendationFeedbackType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RecommendationFeedback_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RecommendationFeedback_userId_listingId_key"
    ON "RecommendationFeedback"("userId", "listingId");
CREATE INDEX "RecommendationFeedback_userId_type_updatedAt_idx"
    ON "RecommendationFeedback"("userId", "type", "updatedAt");
CREATE INDEX "RecommendationFeedback_listingId_type_idx"
    ON "RecommendationFeedback"("listingId", "type");

ALTER TABLE "RecommendationFeedback"
    ADD CONSTRAINT "RecommendationFeedback_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecommendationFeedback"
    ADD CONSTRAINT "RecommendationFeedback_listingId_fkey"
    FOREIGN KEY ("listingId") REFERENCES "Listing"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
