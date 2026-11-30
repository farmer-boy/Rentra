CREATE TYPE "ViewingAppointmentStatus" AS ENUM (
  'REQUESTED', 'CONFIRMED', 'DECLINED', 'CANCELLED', 'COMPLETED'
);
CREATE TYPE "DepositLedgerType" AS ENUM (
  'DEPOSIT_RECEIVED', 'DEPOSIT_RETURNED', 'DEDUCTION'
);
CREATE TYPE "DepositLedgerStatus" AS ENUM (
  'PENDING_CONFIRMATION', 'CONFIRMED', 'DISPUTED'
);

ALTER TABLE "Property"
  ADD COLUMN "estimatedUtilities" INTEGER,
  ADD COLUMN "utilitiesIncluded" BOOLEAN;
ALTER TABLE "Listing"
  ADD COLUMN "estimatedUtilities" INTEGER,
  ADD COLUMN "utilitiesIncluded" BOOLEAN;
ALTER TABLE "RentalRequest" ADD COLUMN "respondedAt" TIMESTAMP(3);

CREATE TABLE "ViewingAppointment" (
  "id" TEXT NOT NULL,
  "listingId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "landlordId" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "status" "ViewingAppointmentStatus" NOT NULL DEFAULT 'REQUESTED',
  "tenantNote" TEXT,
  "landlordNote" TEXT,
  "respondedAt" TIMESTAMP(3),
  "reminder24hSentAt" TIMESTAMP(3),
  "reminder1hSentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ViewingAppointment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DepositLedgerEntry" (
  "id" TEXT NOT NULL,
  "agreementId" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "confirmedById" TEXT,
  "type" "DepositLedgerType" NOT NULL,
  "status" "DepositLedgerStatus" NOT NULL DEFAULT 'PENDING_CONFIRMATION',
  "amount" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'PKR',
  "note" TEXT,
  "confirmedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DepositLedgerEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DepositLedgerEntry_amount_check" CHECK ("amount" > 0)
);

CREATE INDEX "ViewingAppointment_tenantId_scheduledAt_idx"
  ON "ViewingAppointment"("tenantId", "scheduledAt");
CREATE INDEX "ViewingAppointment_landlordId_status_scheduledAt_idx"
  ON "ViewingAppointment"("landlordId", "status", "scheduledAt");
CREATE INDEX "ViewingAppointment_listingId_status_scheduledAt_idx"
  ON "ViewingAppointment"("listingId", "status", "scheduledAt");
CREATE INDEX "DepositLedgerEntry_agreementId_createdAt_idx"
  ON "DepositLedgerEntry"("agreementId", "createdAt");
CREATE INDEX "DepositLedgerEntry_confirmedById_status_idx"
  ON "DepositLedgerEntry"("confirmedById", "status");

ALTER TABLE "ViewingAppointment"
  ADD CONSTRAINT "ViewingAppointment_listingId_fkey"
    FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ViewingAppointment_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ViewingAppointment_landlordId_fkey"
    FOREIGN KEY ("landlordId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ViewingAppointment_tenant_landlord_check"
    CHECK ("tenantId" <> "landlordId");
ALTER TABLE "DepositLedgerEntry"
  ADD CONSTRAINT "DepositLedgerEntry_agreementId_fkey"
    FOREIGN KEY ("agreementId") REFERENCES "Agreement"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "DepositLedgerEntry_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "DepositLedgerEntry_confirmedById_fkey"
    FOREIGN KEY ("confirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
