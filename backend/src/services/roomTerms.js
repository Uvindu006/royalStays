import { pool } from './db.js';

// Run once at startup so existing databases gain the fields used by new bookings.
export async function initializeRoomTerms() {
  await pool.query(`ALTER TABLE rooms
    ADD COLUMN IF NOT EXISTS pending_room_number INTEGER,
    ADD COLUMN IF NOT EXISTS pending_bed_type VARCHAR(50),
    ADD COLUMN IF NOT EXISTS pending_price NUMERIC(10, 2)`);
  await pool.query(`ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS booked_room_number INTEGER,
    ADD COLUMN IF NOT EXISTS booked_bed_type VARCHAR(50),
    ADD COLUMN IF NOT EXISTS booked_price NUMERIC(10, 2)`);
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS rooms_hotel_pending_room_number_unique
    ON rooms (hotel_id, pending_room_number) WHERE pending_room_number IS NOT NULL`);
  await pool.query(`UPDATE bookings b
    SET booked_room_number=COALESCE(b.booked_room_number, r.room_number),
        booked_bed_type=COALESCE(b.booked_bed_type, r.bed_type),
        booked_price=COALESCE(b.booked_price,
          ROUND(b.total_amount / NULLIF(b.check_out - b.check_in, 0), 2), r.price)
    FROM rooms r
    WHERE r.room_id=b.room_id
      AND (b.booked_room_number IS NULL OR b.booked_bed_type IS NULL OR b.booked_price IS NULL)`);
}

// The room row is the coordination point for owner edits and new bookings.
// Apply the complete queued edit only after all pending/accepted stays have ended.
export async function applyPendingRoomTerms(db = pool, roomId = null) {
  await db.query(`UPDATE rooms r
    SET room_number=COALESCE(r.pending_room_number, r.room_number),
        bed_type=COALESCE(r.pending_bed_type, r.bed_type),
        price=COALESCE(r.pending_price, r.price),
        pending_room_number=NULL, pending_bed_type=NULL, pending_price=NULL
    WHERE ($1::integer IS NULL OR r.room_id=$1)
      AND (r.pending_room_number IS NOT NULL OR r.pending_bed_type IS NOT NULL OR r.pending_price IS NOT NULL)
      AND NOT EXISTS (
        SELECT 1 FROM bookings b
        WHERE b.room_id=r.room_id AND b.status IN ('pending','accepted')
          AND b.check_out >= CURRENT_DATE
      )`, [roomId]);
}
