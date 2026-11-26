import express from 'express';
import { pool } from '../services/db.js';
import { applyPendingRoomTerms } from '../services/roomTerms.js';

const router = express.Router();

router.param('userId', (req, res, next, value) => {
  const userId = Number(value);
  if (!Number.isInteger(userId) || userId !== req.user.userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  return next();
});

router.param('orderId', async (req, res, next, value) => {
  try {
    const { rows } = await pool.query(
      'SELECT 1 FROM food_orders WHERE order_id=$1 AND user_id=$2',
      [value, req.user.userId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Order not found' });
    return next();
  } catch {
    return res.status(500).json({ error: 'Authorization check failed' });
  }
});

router.param('bookingId', async (req, res, next, value) => {
  try {
    const { rows } = await pool.query(
      'SELECT 1 FROM bookings WHERE booking_id=$1 AND user_id=$2',
      [value, req.user.userId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Booking not found' });
    return next();
  } catch {
    return res.status(500).json({ error: 'Authorization check failed' });
  }
});

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function parseDateOnly(value) {
  if (typeof value !== 'string' || !DATE_ONLY_PATTERN.test(value)) return null;

  const [year, month, day] = value.split('-').map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);

  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return null;
  }

  return timestamp;
}

function validateStayDates(checkIn, checkOut) {
  const checkInTime = parseDateOnly(checkIn);
  const checkOutTime = parseDateOnly(checkOut);

  if (checkInTime === null || checkOutTime === null) {
    return { error: 'Check-in and check-out must be valid dates' };
  }

  if (checkOutTime <= checkInTime) {
    return { error: 'Check-out must be after check-in' };
  }

  return { nights: (checkOutTime - checkInTime) / MILLISECONDS_PER_DAY };
}

function parsePositiveInteger(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

// List hotels
router.get('/hotels', async (req, res) => {
  try {
    await pool.query('CREATE TABLE IF NOT EXISTS hotel_photos (id SERIAL PRIMARY KEY, hotel_id INT REFERENCES hotels(hotel_id) ON DELETE CASCADE, url TEXT NOT NULL)');
    const { rows } = await pool.query(
      "SELECT h.*, COALESCE((SELECT json_agg(url) FROM hotel_photos p WHERE p.hotel_id=h.hotel_id), '[]') AS photos FROM hotels h ORDER BY h.hotel_id"
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch hotels' });
  }
});

// Hotel food items
router.get('/hotel/:hotelId/foods', async (req, res) => {
  const { hotelId } = req.params;
  const { rows } = await pool.query('SELECT * FROM food_items WHERE hotel_id=$1 AND status=\'available\' ORDER BY food_id', [hotelId]);
  res.json(rows);
});

// Place food order
router.post('/hotel/:hotelId/orders', async (req, res) => {
  const { hotelId } = req.params;
  const { items, pickup_method } = req.body; // items: [{food_id, quantity}]
  const userId = req.user.userId;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order must contain at least one item' });
  }

  // Merge duplicate food_ids (order_id, food_id) must be unique
  const merged = new Map();
  for (const it of items) {
    const foodId = parsePositiveInteger(it.food_id);
    const quantity = parsePositiveInteger(it.quantity);
    if (foodId === null || quantity === null) {
      return res.status(400).json({ error: 'Invalid item in order' });
    }
    merged.set(foodId, (merged.get(foodId) || 0) + quantity);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const priced = [];
    let total = 0;
    for (const [foodId, quantity] of merged) {
      const { rows: r } = await client.query(
        "SELECT price FROM food_items WHERE food_id=$1 AND hotel_id=$2 AND status='available'",
        [foodId, hotelId]
      );
      if (!r[0]) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `Food item ${foodId} not found` });
      }
      priced.push({ foodId, quantity, price: r[0].price });
      total += Number(r[0].price) * quantity;
    }
    const { rows } = await client.query('INSERT INTO food_orders (user_id, hotel_id, total_amount, pickup_method) VALUES ($1,$2,$3,$4) RETURNING order_id', [userId, hotelId, total, pickup_method]);
    const orderId = rows[0].order_id;
    for (const p of priced) {
      await client.query('INSERT INTO food_order_items (order_id, food_id, quantity, item_price) VALUES ($1,$2,$3,$4)', [orderId, p.foodId, p.quantity, p.price]);
    }
    // create payment record to appear in worker payments
    await client.query('INSERT INTO payments (order_id, amount, payment_method) VALUES ($1,$2,$3)', [orderId, total, 'pending']);
    await client.query('COMMIT');
    res.json({ order_id: orderId, total_amount: total });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Failed to place order:', e);
    res.status(500).json({ error: 'Failed to place order' });
  } finally {
    client.release();
  }
});

// Get order details
router.get('/orders/:orderId', async (req, res) => {
  const oid = parseInt(req.params.orderId, 10);
  if (!Number.isInteger(oid)) return res.status(400).json({ error: 'Invalid orderId' });
  const { rows } = await pool.query(
    `SELECT fo.*, COALESCE(json_agg(json_build_object('food_id', foi.food_id, 'name', fi.food_name, 'price', foi.item_price, 'qty', foi.quantity)) FILTER (WHERE foi.order_id IS NOT NULL), '[]') AS items
     FROM food_orders fo
     LEFT JOIN food_order_items foi ON foi.order_id = fo.order_id
     LEFT JOIN food_items fi ON fi.food_id = foi.food_id
     WHERE fo.order_id=$1
     GROUP BY fo.order_id`,
    [oid]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Order not found' });
  res.json(rows[0]);
});

// Cancel an order (only when pending)
router.put('/orders/:orderId/cancel', async (req, res) => {
  const oid = parseInt(req.params.orderId, 10);
  if (!Number.isInteger(oid)) return res.status(400).json({ error: 'Invalid orderId' });
  const { rows: cur } = await pool.query('SELECT status FROM food_orders WHERE order_id=$1', [oid]);
  if (!cur[0]) return res.status(404).json({ error: 'Order not found' });
  if (cur[0].status !== 'pending') return res.status(400).json({ error: 'Only pending orders can be cancelled' });
  const { rows } = await pool.query('UPDATE food_orders SET status=\'cancelled\' WHERE order_id=$1 RETURNING *', [oid]);
  res.json(rows[0]);
});

// List current orders for a user (exclude paid)
router.get('/users/:userId/orders', async (req, res) => {
  const uid = parseInt(req.params.userId, 10);
  if (!Number.isInteger(uid)) return res.status(400).json({ error: 'Invalid userId' });
  const { rows } = await pool.query(
    `SELECT fo.*, COALESCE(json_agg(json_build_object('food_id', foi.food_id, 'name', fi.food_name, 'price', foi.item_price, 'qty', foi.quantity)) FILTER (WHERE foi.order_id IS NOT NULL), '[]') AS items,
            p.payment_id
     FROM food_orders fo
     LEFT JOIN food_order_items foi ON foi.order_id = fo.order_id
     LEFT JOIN food_items fi ON fi.food_id = foi.food_id
     LEFT JOIN payments p ON p.order_id = fo.order_id
     WHERE fo.user_id=$1 AND fo.status IN ('pending','accepted')
     GROUP BY fo.order_id, p.payment_id
     ORDER BY fo.order_id DESC`,
    [uid]
  );
  res.json(rows);
});

// Rooms list
router.get('/hotel/:hotelId/rooms', async (req, res) => {
  const { hotelId } = req.params;
  await applyPendingRoomTerms(pool);
  await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_in DATE");
  await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_out DATE");
  // Ensure current_check_in/out reflect the next incoming booking per room
  await pool.query(
    `WITH next AS (
       SELECT DISTINCT ON (b.room_id)
              b.room_id, b.check_in, b.check_out
       FROM bookings b
       WHERE b.hotel_id=$1
         AND b.status IN ('pending','accepted')
         AND b.check_in >= CURRENT_DATE
       ORDER BY b.room_id, b.check_in ASC
     )
     UPDATE rooms r
        SET current_check_in = n.check_in,
            current_check_out = n.check_out
     FROM next n
     WHERE r.hotel_id=$1 AND r.room_id = n.room_id`,
    [hotelId]
  );
  // Null out current_check_in/out for rooms with no upcoming bookings
  await pool.query(
    `UPDATE rooms r
       SET current_check_in = NULL,
           current_check_out = NULL
     WHERE r.hotel_id=$1
       AND (r.status = 'available' OR r.current_check_out IS NULL OR r.current_check_out < CURRENT_DATE)
       AND NOT EXISTS (
         SELECT 1 FROM bookings b
          WHERE b.room_id = r.room_id
            AND b.hotel_id=$1
            AND b.status IN ('pending','accepted')
            AND b.check_in >= CURRENT_DATE
       )`,
    [hotelId]
  );
  const { check_in, check_out } = req.query;
  if (check_in && check_out) {
    const dateValidation = validateStayDates(check_in, check_out);
    if (dateValidation.error) return res.status(400).json({ error: dateValidation.error });

    // Compute period-aware status: pending blocks booking; accepted shows booked.
    const { rows } = await pool.query(
      `WITH overlapping AS (
         SELECT b.room_id, b.check_in, b.check_out, b.status
         FROM bookings b
         WHERE b.hotel_id=$1
           AND b.status IN ('pending','accepted')
           AND b.check_in < $3::date
           AND b.check_out > $2::date
       ), nearest AS (
         SELECT o.room_id,
                (ARRAY_AGG(o.check_in ORDER BY ABS(o.check_in - $2::date)))[1] AS nearest_check_in,
                (ARRAY_AGG(o.check_out ORDER BY ABS(o.check_in - $2::date)))[1] AS nearest_check_out,
                BOOL_OR(o.status='accepted') AS has_accepted,
                BOOL_OR(o.status='pending') AS has_pending
         FROM overlapping o
         GROUP BY o.room_id
       )
      SELECT r.*, 
        CASE 
          WHEN n.has_accepted THEN 'booked'
          WHEN n.has_pending THEN 'pending'
          WHEN r.status IN ('occupied', 'cleaning') THEN r.status::text
          ELSE 'available'
        END AS status,
              n.nearest_check_in AS period_check_in,
              n.nearest_check_out AS period_check_out
       FROM rooms r
       LEFT JOIN nearest n ON n.room_id = r.room_id
       WHERE r.hotel_id=$1
       ORDER BY r.room_id`,
      [hotelId, check_in, check_out]
    );
    return res.json(rows);
  }
  // Default behavior: auto-set available for rooms whose bookings checked out before today
  await pool.query(
    `UPDATE rooms r
     SET status='available'
     WHERE r.hotel_id=$1
       AND r.status <> 'available'
       AND (r.current_check_out IS NULL OR r.current_check_out < CURRENT_DATE)
       AND NOT EXISTS (
         SELECT 1 FROM bookings b
         WHERE b.room_id = r.room_id
           AND b.check_out >= CURRENT_DATE
       )`,
    [hotelId]
  );
  const { rows } = await pool.query('SELECT * FROM rooms WHERE hotel_id=$1 ORDER BY room_id', [hotelId]);
  res.json(rows);
});

// Book a room
router.post('/hotel/:hotelId/bookings', async (req, res) => {
  const hotelId = parsePositiveInteger(req.params.hotelId);
  const { room_id, check_in, check_out } = req.body || {};
  const userId = req.user.userId;
  const roomId = parsePositiveInteger(room_id);
  const dateValidation = validateStayDates(check_in, check_out);

  if (!hotelId) return res.status(400).json({ error: 'Invalid hotelId' });
  if (!roomId) return res.status(400).json({ error: 'Invalid room_id' });
  if (dateValidation.error) return res.status(400).json({ error: dateValidation.error });

  let client;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await applyPendingRoomTerms(client, roomId);

    const { rows: users } = await client.query(
      "SELECT user_id FROM users WHERE user_id=$1 AND role='customer'",
      [userId]
    );
    if (!users[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Lock the room so two simultaneous requests cannot create overlapping bookings.
    const { rows: rooms } = await client.query(
      'SELECT room_number, bed_type, price FROM rooms WHERE room_id=$1 AND hotel_id=$2 FOR UPDATE',
      [roomId, hotelId]
    );
    if (!rooms[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Room not found in this hotel' });
    }

    const { rows: conflicts } = await client.query(
      `SELECT booking_id
       FROM bookings
       WHERE room_id=$1
         AND status IN ('pending', 'accepted')
         AND check_in < $3::date
         AND check_out > $2::date
       LIMIT 1`,
      [roomId, check_in, check_out]
    );
    if (conflicts[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Room is not available for the selected dates' });
    }

    const total = Number(rooms[0].price) * dateValidation.nights;
    const { rows: bookings } = await client.query(
      `INSERT INTO bookings
         (user_id, hotel_id, room_id, check_in, check_out, total_amount, status,
          booked_room_number, booked_bed_type, booked_price)
       VALUES ($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9)
       RETURNING booking_id`,
      [userId, hotelId, roomId, check_in, check_out, total,
        rooms[0].room_number, rooms[0].bed_type, rooms[0].price]
    );
    const bookingId = bookings[0].booking_id;

    await client.query(
      `UPDATE rooms
       SET status='pending', current_check_in=$2, current_check_out=$3
       WHERE room_id=$1`,
      [roomId, check_in, check_out]
    );
    await client.query(
      "INSERT INTO payments (booking_id, amount, payment_method) VALUES ($1,$2,'pending')",
      [bookingId, total]
    );

    await client.query('COMMIT');
    return res.status(201).json({ booking_id: bookingId, total_amount: total });
  } catch (error) {
    try { await client?.query('ROLLBACK'); } catch {}
    console.error('Failed to create customer booking:', error);

    if (error.code === '23514') {
      return res.status(400).json({ error: 'Check-out must be after check-in' });
    }
    return res.status(500).json({ error: 'Failed to create booking' });
  } finally {
    client?.release();
  }
});

// List current bookings for a user (exclude paid)
router.get('/users/:userId/bookings', async (req, res) => {
  const uid = parseInt(req.params.userId, 10);
  if (!Number.isInteger(uid)) return res.status(400).json({ error: 'Invalid userId' });
  try {
    const { rows } = await pool.query(
      `SELECT b.*, COALESCE(b.booked_room_number, r.room_number) AS room_number,
              COALESCE(b.booked_bed_type, r.bed_type) AS bed_type,
              COALESCE(b.booked_price, r.price) AS price
       FROM bookings b
       JOIN rooms r ON r.room_id = b.room_id
       WHERE b.user_id=$1 AND b.status IN ('pending','accepted')
       ORDER BY b.booking_id DESC`,
      [uid]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch bookings' });
  }
});

// Cancel a booking (only when pending)
router.put('/bookings/:bookingId/cancel', async (req, res) => {
  const bid = parseInt(req.params.bookingId, 10);
  if (!Number.isInteger(bid)) return res.status(400).json({ error: 'Invalid bookingId' });
  const { rows: cur } = await pool.query('SELECT status FROM bookings WHERE booking_id=$1', [bid]);
  if (!cur[0]) return res.status(404).json({ error: 'Booking not found' });
  if (cur[0].status !== 'pending') return res.status(400).json({ error: 'Only pending bookings can be cancelled' });
  const { rows } = await pool.query('UPDATE bookings SET status=\'cancelled\' WHERE booking_id=$1 RETURNING *', [bid]);
  // Archive the cancelled booking and remove from active bookings
  try {
    await pool.query(
      `INSERT INTO bookings_archive (booking_id, user_id, hotel_id, room_id, check_in, check_out, total_amount, status, created_at)
       SELECT booking_id, user_id, hotel_id, room_id, check_in, check_out, total_amount, status, created_at
       FROM bookings WHERE booking_id=$1`,
      [bid]
    );
    await pool.query('DELETE FROM bookings WHERE booking_id=$1', [bid]);
  } catch {}
  // If this was the only upcoming booking for the room, set room to available
  const roomId = rows[0]?.room_id;
  if (roomId) {
    const { rows: nextRows } = await pool.query(
      `SELECT booking_id FROM bookings WHERE room_id=$1 AND status IN ('pending','accepted') AND check_in >= CURRENT_DATE`,
      [roomId]
    );
    if (!nextRows[0]) {
      await pool.query('UPDATE rooms SET status=\'available\' WHERE room_id=$1', [roomId]);
      // Move any remaining active bookings for this room to archive as 'changed'
      try {
        await pool.query(`DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid
            WHERE t.typname='booking_status' AND e.enumlabel='changed'
          ) THEN
            ALTER TYPE booking_status ADD VALUE 'changed';
          END IF;
        END $$;`);
      } catch {}
      await pool.query(
        `INSERT INTO bookings_archive (booking_id, user_id, hotel_id, room_id, check_in, check_out, total_amount, status, created_at)
         SELECT booking_id, user_id, hotel_id, room_id, check_in, check_out, total_amount, 'changed'::booking_status, created_at
         FROM bookings
         WHERE room_id=$1 AND status IN ('pending','accepted')`,
        [roomId]
      );
      await pool.query("DELETE FROM bookings WHERE room_id=$1 AND status IN ('pending','accepted')", [roomId]);
    }
    // Refresh current_check_in/out for the room's hotel
    const { rows: hotelRow } = await pool.query('SELECT hotel_id FROM rooms WHERE room_id=$1', [roomId]);
    const hid = hotelRow[0]?.hotel_id;
    if (hid) {
      await pool.query(
        `WITH next AS (
           SELECT DISTINCT ON (b.room_id)
                  b.room_id, b.check_in, b.check_out
           FROM bookings b
           WHERE b.hotel_id=$1
             AND b.status IN ('pending','accepted')
             AND b.check_in >= CURRENT_DATE
           ORDER BY b.room_id, b.check_in ASC
         )
         UPDATE rooms r
            SET current_check_in = n.check_in,
                current_check_out = n.check_out
         FROM next n
         WHERE r.hotel_id=$1 AND r.room_id = n.room_id`,
        [hid]
      );
      await pool.query(
        `UPDATE rooms r
           SET current_check_in = NULL,
               current_check_out = NULL
         WHERE r.hotel_id=$1
           AND NOT EXISTS (
             SELECT 1 FROM bookings b
              WHERE b.room_id = r.room_id
                AND b.hotel_id=$1
                AND b.status IN ('pending','accepted')
                AND b.check_in >= CURRENT_DATE
           )`,
        [hid]
      );
    }
    await applyPendingRoomTerms(pool, roomId);
  }
  res.json(rows[0]);
});

export default router;
