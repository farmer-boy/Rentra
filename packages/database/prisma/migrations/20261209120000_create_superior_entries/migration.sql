CREATE TABLE "SuperiorEntry" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SuperiorEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SuperiorEntry_userId_createdAt_idx"
  ON "SuperiorEntry"("userId", "createdAt");

ALTER TABLE "SuperiorEntry"
  ADD CONSTRAINT "SuperiorEntry_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;