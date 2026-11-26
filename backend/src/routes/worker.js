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

async function workerCanAccess(req, res, next, query, value) {
  try {
    const { rows } = await pool.query(query, [value, req.user.userId]);
    if (!rows[0]) return res.status(404).json({ error: 'Resource not found' });
    return next();
  } catch {
    return res.status(500).json({ error: 'Authorization check failed' });
  }
}

router.param('hotelId', (req, res, next, value) => workerCanAccess(
  req, res, next,
  'SELECT 1 FROM hotel_workers WHERE hotel_id=$1 AND user_id=$2',
  value
));
router.param('foodId', (req, res, next, value) => workerCanAccess(
  req, res, next,
  `SELECT 1 FROM food_items f JOIN hotel_workers w ON w.hotel_id=f.hotel_id
   WHERE f.food_id=$1 AND w.user_id=$2`,
  value
));
router.param('roomId', (req, res, next, value) => workerCanAccess(
  req, res, next,
  `SELECT 1 FROM rooms r JOIN hotel_workers w ON w.hotel_id=r.hotel_id
   WHERE r.room_id=$1 AND w.user_id=$2`,
  value
));
router.param('orderId', (req, res, next, value) => workerCanAccess(
  req, res, next,
  `SELECT 1 FROM food_orders o JOIN hotel_workers w ON w.hotel_id=o.hotel_id
   WHERE o.order_id=$1 AND w.user_id=$2`,
  value
));
router.param('bookingId', (req, res, next, value) => workerCanAccess(
  req, res, next,
  `SELECT 1 FROM bookings b JOIN hotel_workers w ON w.hotel_id=b.hotel_id
   WHERE b.booking_id=$1 AND w.user_id=$2`,
  value
));
router.param('paymentId', (req, res, next, value) => workerCanAccess(
  req, res, next,
  `SELECT 1
   FROM (
     SELECT payment_id, booking_id, order_id FROM payments
     UNION ALL
     SELECT payment_id, booking_id, order_id FROM payments_archive
   ) p
   LEFT JOIN bookings b ON b.booking_id=p.booking_id
   LEFT JOIN bookings_archive ba ON ba.booking_id=p.booking_id
   LEFT JOIN food_orders o ON o.order_id=p.order_id
   LEFT JOIN food_orders_archive oa ON oa.order_id=p.order_id
   JOIN hotel_workers w ON w.hotel_id=COALESCE(b.hotel_id, ba.hotel_id, o.hotel_id, oa.hotel_id)
   WHERE p.payment_id=$1 AND w.user_id=$2`,
  value
));

// Resolve worker's assigned hotel
router.get('/my-hotel/:userId', async (req, res) => {
  const userId = parseInt(req.params.userId, 10);
  if (!Number.isInteger(userId)) return res.status(400).json({ error: 'Invalid userId' });
  try {
    const { rows } = await pool.query('SELECT hotel_id FROM hotel_workers WHERE user_id=$1 LIMIT 1', [userId]);
    const hotelId = rows[0]?.hotel_id || null;
    res.json({ hotel_id: hotelId });
  } catch (e) {
    res.status(500).json({ error: 'Failed to resolve worker hotel' });
  }
});

// Hotel the logged-in worker is assigned to, or null if unassigned
async function assignedHotelId(userId) {
  const { rows } = await pool.query('SELECT hotel_id FROM hotel_workers WHERE user_id=$1 LIMIT 1', [userId]);
  return rows[0]?.hotel_id || null;
}

// View vacancies (assigned workers only see their own hotel's vacancies)
router.get('/vacancies', async (req, res) => {
  await pool.query('DELETE FROM vacancies WHERE deadline IS NOT NULL AND deadline < CURRENT_DATE');
  const hotelId = await assignedHotelId(req.user.userId);
  const { rows } = await pool.query(
    `SELECT v.*, h.name AS hotel_name FROM vacancies v JOIN hotels h ON v.hotel_id=h.hotel_id
     WHERE $1::int IS NULL OR v.hotel_id=$1
     ORDER BY v.vacancy_id DESC`,
    [hotelId]
  );
  res.json(rows);
});

// Food items for the worker's assigned hotel
router.get('/hotel/:hotelId/foods', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM food_items WHERE hotel_id=$1 ORDER BY food_id DESC',
    [req.params.hotelId]
  );
  res.json(rows);
});

// Apply to vacancy
router.post('/vacancies/:vacancyId/apply', async (req, res) => {
  const { vacancyId } = req.params;
  const { contact, preferred_shifts } = req.body;
  await pool.query('DELETE FROM vacancies WHERE deadline IS NOT NULL AND deadline < CURRENT_DATE');
  const { rows: existing } = await pool.query('SELECT vacancy_id, hotel_id FROM vacancies WHERE vacancy_id=$1 LIMIT 1', [vacancyId]);
  if (!existing[0]) return res.status(404).json({ error: 'Vacancy not found or expired' });
  const hotelId = await assignedHotelId(req.user.userId);
  if (hotelId && existing[0].hotel_id !== hotelId) {
    return res.status(403).json({ error: 'You can only apply to vacancies at your hotel' });
  }
  const { rows: users } = await pool.query('SELECT full_name, email FROM users WHERE user_id=$1', [req.user.userId]);
  if (!users[0]) return res.status(401).json({ error: 'Unauthorized' });
  const { rows } = await pool.query('INSERT INTO applications (vacancy_id, applicant_name, email, contact, preferred_shifts) VALUES ($1,$2,$3,$4,$5) RETURNING *', [vacancyId, users[0].full_name, users[0].email, contact, preferred_shifts]);
  res.json(rows[0]);
});

// Food status update
router.put('/foods/:foodId/status', async (req, res) => {
  const { foodId } = req.params;
  const { status } = req.body; // available | sold_out
  const { rows } = await pool.query('UPDATE food_items SET status=$1 WHERE food_id=$2 RETURNING *', [status, foodId]);
  res.json(rows[0]);
});

// Rooms view
router.get('/hotel/:hotelId/rooms', async (req, res) => {
  const { hotelId } = req.params;
  const hid = parseInt(hotelId, 10);
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_in DATE");
  await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_out DATE");
  await applyPendingRoomTerms(pool);
  const { check_in, check_out } = req.query;
  if (check_in && check_out) {
    try {
      const { rows } = await pool.query(
        `WITH overlapping AS (
           SELECT b.booking_id, b.room_id, b.check_in, b.check_out, b.status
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
                n.nearest_check_out AS period_check_out,
                pending.booking_id AS pending_booking_id,
                pending.check_in AS pending_check_in,
                pending.check_out AS pending_check_out
         FROM rooms r
         LEFT JOIN nearest n ON n.room_id = r.room_id
         LEFT JOIN LATERAL (
           SELECT o.booking_id, o.check_in, o.check_out
           FROM overlapping o
           WHERE o.room_id = r.room_id AND o.status = 'pending'
           ORDER BY ABS(o.check_in - $2::date), o.booking_id
           LIMIT 1
         ) pending ON TRUE
         WHERE r.hotel_id=$1
         ORDER BY r.room_id`,
        [hid, check_in, check_out]
      );
      return res.json(rows);
    } catch (e) {
      return res.status(500).json({ error: 'Failed to compute period availability' });
    }
  }
  // Default behavior maintenance:
  // 1) Clear dates and set available if no future/current bookings
  await pool.query(
    `UPDATE rooms r
     SET status='available', current_check_in=NULL, current_check_out=NULL
     WHERE r.hotel_id=$1
       AND (r.current_check_out IS NULL OR r.current_check_out < CURRENT_DATE)
       AND NOT EXISTS (
         SELECT 1 FROM bookings b
         WHERE b.room_id = r.room_id
           AND b.check_out >= CURRENT_DATE
       )`,
    [hid]
  );
  // 2) Do not force status to 'booked' here; preserve manual or booking-set status
  // 3) Set current_check_in/out to the next upcoming booking (closest future check_in)
  await pool.query(
    `WITH next_booking AS (
       SELECT b.room_id,
              MIN(b.check_in) AS next_check_in
       FROM bookings b
       WHERE b.hotel_id=$1
         AND b.check_in >= CURRENT_DATE
       GROUP BY b.room_id
     )
     UPDATE rooms r
     SET current_check_in = nb.next_check_in,
         current_check_out = (
           SELECT b2.check_out FROM bookings b2
           WHERE b2.room_id = r.room_id AND b2.check_in = nb.next_check_in
           ORDER BY b2.check_out DESC LIMIT 1
         )
     FROM next_booking nb
     WHERE r.hotel_id=$1 AND r.room_id = nb.room_id AND r.status='booked'`,
    [hid]
  );
  const { rows } = await pool.query(
    `SELECT r.*, pending.booking_id AS pending_booking_id,
            pending.check_in AS pending_check_in,
            pending.check_out AS pending_check_out
     FROM rooms r
     LEFT JOIN LATERAL (
       SELECT b.booking_id, b.check_in, b.check_out
       FROM bookings b
       WHERE b.room_id = r.room_id AND b.status = 'pending'
         AND b.check_out >= CURRENT_DATE
       ORDER BY b.check_in, b.booking_id
       LIMIT 1
     ) pending ON TRUE
     WHERE r.hotel_id=$1 ORDER BY r.room_id`,
    [hid]
  );
  res.json(rows);
});

// Update room status (availability) only
router.put('/rooms/:roomId/status', async (req, res) => {
  const { roomId } = req.params;
  const { status, current_check_in, current_check_out } = req.body;
  const allowed = ['available','booked','occupied','cleaning'];
  if (!allowed.includes(String(status))) return res.status(400).json({ error: 'Invalid status' });
  if (String(status) === 'available') {
    const { rows: active } = await pool.query(
      `SELECT 1 FROM bookings WHERE room_id=$1 AND status IN ('pending','accepted')
       AND check_out >= CURRENT_DATE LIMIT 1`, [roomId]
    );
    if (active[0]) return res.status(409).json({ error: 'Room has an active booking' });
    const { rows } = await pool.query('UPDATE rooms SET status=$1, current_check_in=NULL, current_check_out=NULL WHERE room_id=$2 RETURNING *', [status, roomId]);
    // When a room becomes available, move active bookings for that room (pending/accepted) to archive with status 'changed'
    try {
      // Ensure booking_status has 'changed'
      await pool.query(`DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid
          WHERE t.typname='booking_status' AND e.enumlabel='changed'
        ) THEN
          ALTER TYPE booking_status ADD VALUE 'changed';
        END IF;
      END $$;`);
    } catch { /* ignore */ }
    await pool.query(
      `INSERT INTO bookings_archive (booking_id, user_id, hotel_id, room_id, check_in, check_out, total_amount, status, created_at)
       SELECT booking_id, user_id, hotel_id, room_id, check_in, check_out, total_amount, 'changed'::booking_status, created_at
       FROM bookings
       WHERE room_id=$1 AND status IN ('pending','accepted')`,
      [roomId]
    );
    await pool.query("DELETE FROM bookings WHERE room_id=$1 AND status IN ('pending','accepted')", [roomId]);
    await applyPendingRoomTerms(pool, Number(roomId));
    return res.json(rows[0]);
  }
  const { rows } = await pool.query('UPDATE rooms SET status=$1, current_check_in=COALESCE($3::date, current_check_in), current_check_out=COALESCE($4::date, current_check_out) WHERE room_id=$2 RETURNING *', [status, roomId, current_check_in ?? null, current_check_out ?? null]);
  res.json(rows[0]);
});

// Worker creates a booking for a customer (may create user if not exists)
router.post('/hotel/:hotelId/bookings', async (req, res) => {
  const hid = parseInt(req.params.hotelId, 10);
  const { room_id, check_in, check_out, customer_full_name, contact, email } = req.body;
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  if (!room_id || !check_in || !check_out) return res.status(400).json({ error: 'Missing booking details' });
  let client;
  try {
    await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_in DATE");
    await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_out DATE");
    client = await pool.connect();
    await client.query('BEGIN');
    // Ensure booking_status has 'accepted' since worker bookings skip pending stage
    try {
      await client.query(`DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid
          WHERE t.typname='booking_status' AND e.enumlabel='accepted'
        ) THEN
          ALTER TYPE booking_status ADD VALUE 'accepted';
        END IF;
      END $$;`);
    } catch { /* ignore */ }
    // resolve or create customer user
    let userId = null;
    if (email) {
      const u = await client.query('SELECT user_id FROM users WHERE email=$1', [email]);
      if (u.rows[0]) {
        userId = u.rows[0].user_id;
      } else {
        const { rows: created } = await client.query(
          'INSERT INTO users (full_name, email, contact, password_hash, role) VALUES ($1,$2,$3,$4,$5) RETURNING user_id',
          [customer_full_name || 'Guest', email, contact || null, 'guest', 'customer']
        );
        userId = created[0].user_id;
      }
    }
    // verify room belongs to the same hotel to avoid cross-room updates
    await applyPendingRoomTerms(client, Number(room_id));
    const roomCheck = await client.query('SELECT room_number, bed_type, price FROM rooms WHERE room_id=$1 AND hotel_id=$2 FOR UPDATE', [room_id, hid]);
    if (!roomCheck.rows[0]) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Room not found in hotel' }); }
    const { rows: conflicts } = await client.query(
      `SELECT 1 FROM bookings WHERE room_id=$1 AND status IN ('pending','accepted')
       AND check_in < $3::date AND check_out > $2::date LIMIT 1`,
      [room_id, check_in, check_out]
    );
    if (conflicts[0]) { await client.query('ROLLBACK'); return res.status(409).json({ error: 'Room is not available for the selected dates' }); }
    const price = Number(roomCheck.rows[0].price);
    const nights = Math.max(1, Math.ceil((new Date(check_out) - new Date(check_in)) / (24*3600*1000)));
    const total = price * nights;
    const { rows } = await client.query(
      `INSERT INTO bookings (user_id, hotel_id, room_id, check_in, check_out, total_amount, status,
        booked_room_number, booked_bed_type, booked_price)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING booking_id`,
      [userId, hid, room_id, check_in, check_out, total, 'accepted',
        roomCheck.rows[0].room_number, roomCheck.rows[0].bed_type, roomCheck.rows[0].price]
    );
    await client.query('UPDATE rooms SET status=\'booked\', current_check_in=$2, current_check_out=$3 WHERE room_id=$1 AND hotel_id=$4', [room_id, check_in, check_out, hid]);
    await client.query('INSERT INTO payments (booking_id, amount, payment_method) VALUES ($1,$2,$3)', [rows[0].booking_id, total, 'pending']);
    await client.query('COMMIT');
    res.json({ booking_id: rows[0].booking_id, total_amount: total });
  } catch (e) {
    try { await client?.query('ROLLBACK'); } catch {}
    res.status(400).json({ error: 'Failed to create booking' });
  } finally {
    client?.release();
  }
});

// Payments mark as paid
router.put('/payments/:paymentId/paid', async (req, res) => {
  const { paymentId } = req.params;
  // Resolve related order/booking from payments or payments_archive
  const { rows: pay } = await pool.query(
    `WITH pay AS (
       SELECT payment_id, booking_id, order_id FROM payments WHERE payment_id=$1
       UNION ALL
       SELECT payment_id, booking_id, order_id FROM payments_archive WHERE payment_id=$1
     )
     SELECT * FROM pay LIMIT 1`,
    [paymentId]
  );
  if (!pay[0]) return res.status(404).json({ error: 'Payment not found' });
  const { booking_id, order_id } = pay[0];
  // If this is for a room booking, capture room_id before status update moves row to archive
  let roomId = null;
  if (booking_id) {
    const { rows: bk } = await pool.query('SELECT room_id FROM bookings WHERE booking_id=$1', [booking_id]);
    roomId = bk[0]?.room_id || null;
    await pool.query('UPDATE bookings SET status=\'paid\' WHERE booking_id=$1', [booking_id]);
  }
  if (order_id) await pool.query('UPDATE food_orders SET status=\'paid\' WHERE order_id=$1', [order_id]);
  // Stamp created_at for both payments and archive (archive will usually contain the row due to trigger)
  await pool.query('UPDATE payments SET created_at=NOW() WHERE payment_id=$1', [paymentId]);
  await pool.query('UPDATE payments_archive SET created_at=NOW() WHERE payment_id=$1', [paymentId]);
  // After paying a booking, update room's next upcoming booking dates and status
  if (roomId) {
    await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_in DATE");
    await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_out DATE");
    const { rows: nextRows } = await pool.query(
      `SELECT booking_id, status, check_in, check_out
       FROM bookings
       WHERE room_id=$1 AND check_in >= CURRENT_DATE
       ORDER BY check_in ASC
       LIMIT 1`,
      [roomId]
    );
    if (!nextRows[0]) {
      await pool.query('UPDATE rooms SET status=\'available\', current_check_in=NULL, current_check_out=NULL WHERE room_id=$1', [roomId]);
      // Purge any remaining active bookings for this room when it becomes available
      await pool.query("DELETE FROM bookings WHERE room_id=$1 AND status IN ('pending','accepted')", [roomId]);
      await applyPendingRoomTerms(pool, roomId);
    } else {
      const next = nextRows[0];
      // Ensure 'pending' exists in room_status enum if needed
      if (next.status === 'accepted') {
        await pool.query('UPDATE rooms SET status=\'booked\', current_check_in=$2, current_check_out=$3 WHERE room_id=$1', [roomId, next.check_in, next.check_out]);
      } else {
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
        await pool.query('UPDATE rooms SET status=\'pending\', current_check_in=$2, current_check_out=$3 WHERE room_id=$1', [roomId, next.check_in, next.check_out]);
      }
    }
  }
  res.json({ payment_id: Number(paymentId), booking_id, order_id, status: 'paid' });
});

// Mark a specific order as paid, even if no payment record exists yet
router.put('/orders/:orderId/paid', async (req, res) => {
  const oid = parseInt(req.params.orderId, 10);
  if (!Number.isInteger(oid)) return res.status(400).json({ error: 'Invalid orderId' });
  try {
    const { rows: ordRows } = await pool.query('SELECT total_amount FROM food_orders WHERE order_id=$1', [oid]);
    if (!ordRows[0]) return res.status(404).json({ error: 'Order not found' });
    const amount = Number(ordRows[0].total_amount);
    // Upsert payment row for this order if missing
    const { rows: payRows } = await pool.query('SELECT payment_id FROM payments WHERE order_id=$1', [oid]);
    let paymentId = payRows[0]?.payment_id || null;
    if (!paymentId) {
      const { rows: created } = await pool.query('INSERT INTO payments (order_id, amount, payment_method) VALUES ($1,$2,$3) RETURNING payment_id', [oid, amount, 'manual']);
      paymentId = created[0].payment_id;
    }
    // Mark order paid and stamp payment
    await pool.query('UPDATE food_orders SET status=\'paid\' WHERE order_id=$1', [oid]);
    const { rows } = await pool.query('UPDATE payments SET created_at=NOW() WHERE payment_id=$1 RETURNING *', [paymentId]);
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: 'Failed to mark order paid' });
  }
});

// List pending/accepted food orders for a hotel (with items and payment id)
router.get('/hotel/:hotelId/orders', async (req, res) => {
  const hid = parseInt(req.params.hotelId, 10);
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  try {
    // Ensure enum has 'accepted' state
    await pool.query(`DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid
        WHERE t.typname='order_status' AND e.enumlabel='accepted'
      ) THEN
        ALTER TYPE order_status ADD VALUE 'accepted';
      END IF;
    END $$;`);
  } catch { /* ignore */ }
  try {
    const { rows } = await pool.query(
      `SELECT fo.*, p.payment_id,
              COALESCE(json_agg(json_build_object('food_id', foi.food_id, 'name', fi.food_name, 'price', foi.item_price, 'qty', foi.quantity)) FILTER (WHERE foi.order_id IS NOT NULL), '[]') AS items
       FROM food_orders fo
       LEFT JOIN payments p ON p.order_id = fo.order_id
       LEFT JOIN food_order_items foi ON foi.order_id = fo.order_id
       LEFT JOIN food_items fi ON fi.food_id = foi.food_id
       WHERE fo.hotel_id=$1 AND fo.status IN ('pending','accepted')
       GROUP BY fo.order_id, p.payment_id
       ORDER BY fo.order_id DESC`,
      [hid]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Accept an order (only from pending)
router.put('/orders/:orderId/accept', async (req, res) => {
  const oid = parseInt(req.params.orderId, 10);
  if (!Number.isInteger(oid)) return res.status(400).json({ error: 'Invalid orderId' });
  try {
    // Ensure enum has 'accepted'
    await pool.query(`DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid
        WHERE t.typname='order_status' AND e.enumlabel='accepted'
      ) THEN
        ALTER TYPE order_status ADD VALUE 'accepted';
      END IF;
    END $$;`);
  } catch { /* ignore */ }
  try {
    const { rows: cur } = await pool.query('SELECT status FROM food_orders WHERE order_id=$1', [oid]);
    if (!cur[0]) return res.status(404).json({ error: 'Order not found' });
    if (cur[0].status !== 'pending') return res.status(400).json({ error: 'Only pending orders can be accepted' });
    const { rows } = await pool.query('UPDATE food_orders SET status=\'accepted\' WHERE order_id=$1 RETURNING *', [oid]);
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: 'Failed to accept order' });
  }
});

// List pending bookings for a hotel (for payment marking)
router.get('/hotel/:hotelId/bookings', async (req, res) => {
  const hid = parseInt(req.params.hotelId, 10);
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  try {
    // ensure booking_status has 'accepted'
    try {
      await pool.query(`DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid
          WHERE t.typname='booking_status' AND e.enumlabel='accepted'
        ) THEN
          ALTER TYPE booking_status ADD VALUE 'accepted';
        END IF;
      END $$;`);
    } catch {}
    const { rows } = await pool.query(
      `SELECT b.*, p.payment_id
       FROM bookings b
       LEFT JOIN payments p ON p.booking_id = b.booking_id
       WHERE b.hotel_id=$1 AND b.status IN ('pending','accepted')
       ORDER BY b.booking_id DESC`,
      [hid]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch bookings' });
  }
});

// Accept a pending booking: mark bookings.accepted and rooms.booked
router.put('/bookings/:bookingId/accept', async (req, res) => {
  const bid = parseInt(req.params.bookingId, 10);
  if (!Number.isInteger(bid)) return res.status(400).json({ error: 'Invalid bookingId' });
  await pool.query('ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_in DATE');
  await pool.query('ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_out DATE');
  // add accepted to booking_status if missing
  try {
    await pool.query(`DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid=t.oid
        WHERE t.typname='booking_status' AND e.enumlabel='accepted'
      ) THEN
        ALTER TYPE booking_status ADD VALUE 'accepted';
      END IF;
    END $$;`);
  } catch {}
  const { rows: cur } = await pool.query('SELECT room_id, status, check_in, check_out FROM bookings WHERE booking_id=$1', [bid]);
  if (!cur[0]) return res.status(404).json({ error: 'Booking not found' });
  if (cur[0].status !== 'pending') return res.status(400).json({ error: 'Only pending bookings can be accepted' });
  await pool.query('UPDATE bookings SET status=\'accepted\' WHERE booking_id=$1', [bid]);
  await pool.query('UPDATE rooms SET status=\'booked\', current_check_in=$2, current_check_out=$3 WHERE room_id=$1', [cur[0].room_id, cur[0].check_in, cur[0].check_out]);
  const { rows } = await pool.query('SELECT * FROM bookings WHERE booking_id=$1', [bid]);
  res.json(rows[0]);
});

// Mark booking paid (upsert payment) and maintain room status for next bookings
router.put('/bookings/:bookingId/paid', async (req, res) => {
  const bid = parseInt(req.params.bookingId, 10);
  if (!Number.isInteger(bid)) return res.status(400).json({ error: 'Invalid bookingId' });
  try {
    const { rows: bk } = await pool.query('SELECT room_id, hotel_id, total_amount FROM bookings WHERE booking_id=$1', [bid]);
    if (!bk[0]) return res.status(404).json({ error: 'Booking not found' });
    const { room_id, total_amount } = bk[0];
    const { rows: payRows } = await pool.query('SELECT payment_id FROM payments WHERE booking_id=$1', [bid]);
    let paymentId = payRows[0]?.payment_id || null;
    if (!paymentId) {
      const { rows: created } = await pool.query('INSERT INTO payments (booking_id, amount, payment_method) VALUES ($1,$2,$3) RETURNING payment_id', [bid, Number(total_amount), 'manual']);
      paymentId = created[0].payment_id;
    }
    await pool.query('UPDATE bookings SET status=\'paid\' WHERE booking_id=$1', [bid]);
    await pool.query('UPDATE payments SET created_at=NOW() WHERE payment_id=$1', [paymentId]);
    await pool.query('UPDATE payments_archive SET created_at=NOW() WHERE payment_id=$1', [paymentId]);
    // Room status maintenance
    await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_in DATE");
    await pool.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_check_out DATE");
    const { rows: nextRows } = await pool.query(
      `SELECT booking_id, status, check_in, check_out
       FROM bookings
       WHERE room_id=$1 AND booking_id <> $2 AND check_in >= CURRENT_DATE
       ORDER BY check_in ASC
       LIMIT 1`,
      [room_id, bid]
    );
    if (!nextRows[0]) {
      await pool.query('UPDATE rooms SET status=\'available\', current_check_in=NULL, current_check_out=NULL WHERE room_id=$1', [room_id]);
      // Purge any remaining active bookings for this room when it becomes available
      await pool.query("DELETE FROM bookings WHERE room_id=$1 AND status IN ('pending','accepted')", [room_id]);
      await applyPendingRoomTerms(pool, room_id);
    } else {
      const next = nextRows[0];
      if (next.status === 'accepted') {
        await pool.query('UPDATE rooms SET status=\'booked\', current_check_in=$2, current_check_out=$3 WHERE room_id=$1', [room_id, next.check_in, next.check_out]);
      } else {
        // pending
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
        await pool.query('UPDATE rooms SET status=\'pending\', current_check_in=$2, current_check_out=$3 WHERE room_id=$1', [room_id, next.check_in, next.check_out]);
      }
    }
    res.json({ booking_id: bid, payment_id: paymentId, status: 'paid' });
  } catch (e) {
    res.status(500).json({ error: 'Failed to mark booking paid' });
  }
});

export default router;
