ALTER TABLE "RentalRequest"
  ADD COLUMN "selectedHotelRoomId" TEXT;

CREATE INDEX "RentalRequest_selectedHotelRoomId_status_idx"
  ON "RentalRequest"("selectedHotelRoomId", "status");

ALTER TABLE "RentalRequest"
  ADD CONSTRAINT "RentalRequest_selectedHotelRoomId_fkey"
  FOREIGN KEY ("selectedHotelRoomId") REFERENCES "HotelRoom"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
