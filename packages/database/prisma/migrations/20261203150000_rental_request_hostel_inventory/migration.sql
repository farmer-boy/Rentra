ALTER TABLE "RentalRequest"
  ADD COLUMN "selectedHostelRoomId" TEXT,
  ADD COLUMN "selectedHostelBedId" TEXT;

CREATE INDEX "RentalRequest_selectedHostelRoomId_status_idx"
  ON "RentalRequest"("selectedHostelRoomId", "status");
CREATE INDEX "RentalRequest_selectedHostelBedId_status_idx"
  ON "RentalRequest"("selectedHostelBedId", "status");

ALTER TABLE "RentalRequest"
  ADD CONSTRAINT "RentalRequest_selectedHostelRoomId_fkey"
  FOREIGN KEY ("selectedHostelRoomId") REFERENCES "HostelRoom"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RentalRequest"
  ADD CONSTRAINT "RentalRequest_selectedHostelBedId_fkey"
  FOREIGN KEY ("selectedHostelBedId") REFERENCES "HostelBed"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
