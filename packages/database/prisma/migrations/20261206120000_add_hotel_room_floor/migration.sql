-- Store the actual floor for every physical hotel room in its inventory.
ALTER TABLE "HotelRoom"
  ADD COLUMN IF NOT EXISTS "floor" TEXT;
