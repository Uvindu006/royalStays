import express from 'express';
import { pool } from '../services/db.js';

const router = express.Router();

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
  const { user_id, items, pickup_method } = req.body; // items: [{food_id, quantity}]
  const total = (await Promise.all(items.map(async (it) => {
    const { rows } = await pool.query('SELECT price FROM food_items WHERE food_id=$1', [it.food_id]);
    return Number(rows[0].price) * it.quantity;
  }))).reduce((a,b)=>a+b,0);
  const { rows } = await pool.query('INSERT INTO food_orders (user_id, hotel_id, total_amount, pickup_method) VALUES ($1,$2,$3,$4) RETURNING order_id', [user_id, hotelId, total, pickup_method]);
  const orderId = rows[0].order_id;
  for (const it of items) {
    const { rows: r } = await pool.query('SELECT price FROM food_items WHERE food_id=$1', [it.food_id]);
    await pool.query('INSERT INTO food_order_items (order_id, food_id, quantity, item_price) VALUES ($1,$2,$3,$4)', [orderId, it.food_id, it.quantity, r[0].price]);
  }
  // create payment record to appear in worker payments
  await pool.query('INSERT INTO payments (order_id, amount, payment_method) VALUES ($1,$2,$3)', [orderId, total, 'pending']);
  res.json({ order_id: orderId, total_amount: total });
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
          WHEN r.status='available' THEN 'available'
          WHEN n.has_accepted THEN 'booked'
          WHEN n.has_pending THEN 'pending'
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
  const { hotelId } = req.params;
  const { user_id, room_id, check_in, check_out } = req.body;
  const priceRes = await pool.query('SELECT price FROM rooms WHERE room_id=$1', [room_id]);
  const nights = Math.max(1, Math.ceil((new Date(check_out) - new Date(check_in)) / (24*3600*1000)));
  const total = Number(priceRes.rows[0].price) * nights;
  // ensure columns exist for current_check_in/out
  await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_in DATE");
  await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_out DATE");
  // booking starts as pending; room status becomes pending
  const { rows } = await pool.query('INSERT INTO bookings (user_id, hotel_id, room_id, check_in, check_out, total_amount, status) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING booking_id', [user_id, hotelId, room_id, check_in, check_out, total, 'pending']);
  // allow room_status to include 'pending'
  try {
    await pool.query(`DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid
        WHERE t.typname='room_status' AND e.enumlabel='pending'
      ) THEN
        ALTER TYPE room_status ADD VALUE 'pending';
      END IF;
    END $$;`);
  } catch {}
  // Update room status to pending
  await pool.query('UPDATE rooms SET status=\'pending\' WHERE room_id=$1', [room_id]);
  // Refresh current_check_in/out based on next upcoming booking for the hotel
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
  await pool.query('INSERT INTO payments (booking_id, amount, payment_method) VALUES ($1,$2,$3)', [rows[0].booking_id, total, 'pending']);
  res.json({ booking_id: rows[0].booking_id, total_amount: total });
});

// List current bookings for a user (exclude paid)
router.get('/users/:userId/bookings', async (req, res) => {
  const uid = parseInt(req.params.userId, 10);
  if (!Number.isInteger(uid)) return res.status(400).json({ error: 'Invalid userId' });
  try {
    const { rows } = await pool.query(
      `SELECT b.*, r.room_number, r.price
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
  }
  res.json(rows[0]);
});

export default router;
