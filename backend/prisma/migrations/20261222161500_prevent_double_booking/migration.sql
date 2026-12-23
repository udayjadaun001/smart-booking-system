-- Enable btree_gist so GiST can combine "=" (provider_id) with range overlap "&&"
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Prevent overlapping active bookings for the same provider at the DB level
ALTER TABLE "bookings"
ADD CONSTRAINT "no_overlapping_active_bookings"
EXCLUDE USING gist (
  "provider_id" WITH =,
  tsrange("start_time", "end_time", '[)') WITH &&
)
WHERE ("status" IN ('PENDING', 'CONFIRMED'));