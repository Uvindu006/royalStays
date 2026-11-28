import express from 'express';
import { pool } from '../services/db.js';
import { applyPendingRoomTerms } from '../services/roomTerms.js';

const router = express.Router();

router.param('ownerId', (req, res, next, value) => {
  const ownerId = Number(value);
  if (!Number.isInteger(ownerId) || ownerId !== req.user.userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  return next();
});

router.param('hotelId', async (req, res, next, value) => {
  const hotelId = Number(value);
  if (!Number.isInteger(hotelId) || hotelId <= 0) return res.status(400).json({ error: 'Invalid hotelId' });
  try {
    const { rows } = await pool.query(
      'SELECT 1 FROM hotels WHERE hotel_id=$1 AND owner_id=$2',
      [hotelId, req.user.userId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Hotel not found' });
    return next();
  } catch {
    return res.status(500).json({ error: 'Authorization check failed' });
  }
});

router.param('foodId', async (req, res, next, value) => {
  try {
    const { rows } = await pool.query(
      `SELECT 1 FROM food_items f JOIN hotels h ON h.hotel_id=f.hotel_id
       WHERE f.food_id=$1 AND h.owner_id=$2`,
      [value, req.user.userId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Food item not found' });
    return next();
  } catch {
    return res.status(500).json({ error: 'Authorization check failed' });
  }
});

router.param('roomId', async (req, res, next, value) => {
  try {
    const { rows } = await pool.query(
      `SELECT 1 FROM rooms r JOIN hotels h ON h.hotel_id=r.hotel_id
       WHERE r.room_id=$1 AND h.owner_id=$2`,
      [value, req.user.userId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Room not found' });
    return next();
  } catch {
    return res.status(500).json({ error: 'Authorization check failed' });
  }
});

// Check if an owner already has a hotel
router.get('/has-hotel/:ownerId', async (req, res) => {
  const ownerId = parseInt(req.params.ownerId, 10);
  if (!Number.isInteger(ownerId)) return res.status(400).json({ error: 'Invalid ownerId' });
  try {
    const { rows } = await pool.query('SELECT hotel_id FROM hotels WHERE owner_id=$1 LIMIT 1', [ownerId]);
    const hotel = rows[0];
    res.json({ hasHotel: !!hotel, hotel_id: hotel?.hotel_id || null });
  } catch (e) {
    res.status(500).json({ error: 'Failed to check owner hotel' });
  }
});

// Add/update hotel photos (store URLs)
router.post('/hotel/:hotelId/photos', async (req, res) => {
  const { hotelId } = req.params;
  const hid = parseInt(hotelId, 10);
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  const { photos } = req.body; // array of URLs
  try {
    await pool.query('CREATE TABLE IF NOT EXISTS hotel_photos (id SERIAL PRIMARY KEY, hotel_id INT REFERENCES hotels(hotel_id) ON DELETE CASCADE, url TEXT NOT NULL)');
    await pool.query('DELETE FROM hotel_photos WHERE hotel_id=$1', [hid]);
    for (const url of photos) {
      await pool.query('INSERT INTO hotel_photos (hotel_id, url) VALUES ($1,$2)', [hid, url]);
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Food CRUD
// Returns { name, price } when valid, otherwise an error message string
const parseFood = ({ food_name, price }) => {
  const name = String(food_name ?? '').trim();
  const rawPrice = String(price ?? '').trim();
  const amount = Number(rawPrice);
  if (!name && !rawPrice) return 'Please enter the food name and price';
  if (!name) return 'Please enter the food name';
  if (name.length > 100) return 'Food name must be 100 characters or fewer';
  if (!rawPrice) return 'Please enter the price';
  if (!Number.isFinite(amount) || amount < 0) return 'Price must be a number of 0 or more';
  return { name, price: amount };
};

router.get('/hotel/:hotelId/foods', async (req, res) => {
  const { hotelId } = req.params;
  const hid = parseInt(hotelId, 10);
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  try {
    const { rows } = await pool.query('SELECT * FROM food_items WHERE hotel_id=$1 ORDER BY food_id DESC', [hid]);
    res.json(rows);
  } catch (e) {
    console.error('Load foods error:', e);
    res.status(500).json({ error: 'Failed to load food items' });
  }
});
router.post('/hotel/:hotelId/foods', async (req, res) => {
  const { hotelId } = req.params;
  const hid = parseInt(hotelId, 10);
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  const food = parseFood(req.body);
  if (typeof food === 'string') return res.status(400).json({ error: food });
  try {
    const { rows } = await pool.query('INSERT INTO food_items (hotel_id, food_name, price) VALUES ($1,$2,$3) RETURNING *', [hid, food.name, food.price]);
    res.json(rows[0]);
  } catch (e) {
    console.error('Add food error:', e);
    res.status(500).json({ error: 'Failed to add food item' });
  }
});
router.put('/foods/:foodId', async (req, res) => {
  const { foodId } = req.params;
  const food = parseFood(req.body);
  if (typeof food === 'string') return res.status(400).json({ error: food });
  try {
    const { rows } = await pool.query('UPDATE food_items SET food_name=$1, price=$2 WHERE food_id=$3 RETURNING *', [food.name, food.price, foodId]);
    res.json(rows[0]);
  } catch (e) {
    console.error('Update food error:', e);
    res.status(500).json({ error: 'Failed to update food item' });
  }
});

// Rooms CRUD + status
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
                  WHEN r.status <> 'available'
                       AND (r.current_check_in IS NULL OR r.current_check_out IS NULL
                            OR (r.current_check_in < $3::date AND r.current_check_out > $2::date))
                    THEN r.status::text
                  ELSE 'available'
                END AS status,
                n.nearest_check_in AS period_check_in,
                n.nearest_check_out AS period_check_out,
                active.check_in AS booking_check_in,
                active.check_out AS booking_check_out,
                (active.booking_id IS NOT NULL) AS booking_locked
         FROM rooms r
         LEFT JOIN nearest n ON n.room_id = r.room_id
         LEFT JOIN LATERAL (
           SELECT b.booking_id, b.check_in, b.check_out
           FROM bookings b
           WHERE b.room_id = r.room_id
             AND b.status IN ('pending','accepted')
             AND b.check_out >= CURRENT_DATE
           ORDER BY b.check_in ASC
           LIMIT 1
         ) active ON TRUE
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
  //    (a status the owner set manually stays until its check-out date passes)
  await pool.query(
    `UPDATE rooms r
     SET status='available', current_check_in=NULL, current_check_out=NULL
     WHERE r.hotel_id=$1
       AND (r.current_check_out IS NULL OR r.current_check_out < CURRENT_DATE)
       AND NOT EXISTS (
          SELECT 1 FROM bookings b
          WHERE b.room_id = r.room_id
            AND b.status IN ('pending','accepted')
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
         AND b.status IN ('pending','accepted')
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
    `SELECT r.*,
            CASE
              WHEN active.status='accepted' THEN 'booked'
              WHEN active.status='pending' THEN 'pending'
              ELSE r.status::text
            END AS status,
            active.check_in AS booking_check_in,
            active.check_out AS booking_check_out,
            (active.booking_id IS NOT NULL) AS booking_locked
     FROM rooms r
     LEFT JOIN LATERAL (
       SELECT b.booking_id, b.status, b.check_in, b.check_out
       FROM bookings b
       WHERE b.room_id = r.room_id
         AND b.status IN ('pending','accepted')
         AND b.check_out >= CURRENT_DATE
       ORDER BY b.check_in ASC
       LIMIT 1
     ) active ON TRUE
     WHERE r.hotel_id=$1
     ORDER BY r.room_id`,
    [hid]
  );
  res.json(rows);
});

// Bulk create rooms for a hotel
router.post('/hotel/:hotelId/rooms/bulk', async (req, res) => {
  const { hotelId } = req.params;
  const hid = parseInt(hotelId, 10);
  const { from, to, bed_type, price, status } = req.body;
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  const start = parseInt(from, 10);
  const end = parseInt(to, 10);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start <= 0 || end < start || end - start + 1 > 1000) {
    return res.status(400).json({ error: 'Invalid room range' });
  }
  const s = String(status || 'available');
  const b = bed_type || 'single';
  const p = Number(price || 0);
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query('SELECT 1 FROM hotels WHERE hotel_id=$1 FOR UPDATE', [hid]);
    const inserted = [];
    for (let num = start; num <= end; num++) {
      // Skip if room_number already exists for hotel
      const { rows: exists } = await client.query('SELECT room_id FROM rooms WHERE hotel_id=$1 AND (room_number=$2 OR pending_room_number=$2)', [hid, num]);
      if (exists.length) continue;
      const { rows } = await client.query(
        'INSERT INTO rooms (hotel_id, room_id, room_number, bed_type, price, status) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
        [hid, num, num, b, p, s]
      );
      inserted.push(rows[0]);
    }
    await client.query('COMMIT');
    res.json({ created: inserted.length, rooms: inserted });
  } catch (e) {
    try { await client?.query('ROLLBACK'); } catch {}
    res.status(500).json({ error: 'Failed to create rooms' });
  } finally {
    client?.release();
  }
});
router.put('/rooms/:roomId', async (req, res) => {
  const roomId = parseInt(req.params.roomId, 10);
  if (!Number.isInteger(roomId)) return res.status(400).json({ error: 'Invalid roomId' });
  const { bed_type, price, status, room_number, current_check_in, current_check_out } = req.body;
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const { rows: location } = await client.query('SELECT hotel_id FROM rooms WHERE room_id=$1', [roomId]);
    if (!location[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Room not found' });
    }
    await client.query('SELECT 1 FROM hotels WHERE hotel_id=$1 FOR UPDATE', [location[0].hotel_id]);
    const { rows: rooms } = await client.query('SELECT room_id, hotel_id, room_number, status FROM rooms WHERE room_id=$1 FOR UPDATE', [roomId]);
    if (!rooms[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Room not found' });
    }
    const nextNumber = Number(room_number ?? rooms[0].room_number);
    if (!Number.isInteger(nextNumber) || nextNumber <= 0 || !String(bed_type || '').trim() || !Number.isFinite(Number(price)) || Number(price) < 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Enter a valid room number, bed type and price' });
    }
    const { rows: duplicate } = await client.query(
      `SELECT 1 FROM rooms WHERE hotel_id=$1 AND room_id<>$2
       AND (room_number=$3 OR pending_room_number=$3) LIMIT 1`,
      [rooms[0].hotel_id, roomId, nextNumber]
    );
    if (duplicate[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Room number is already in use or scheduled for another room' });
    }
    if (status !== undefined && status !== 'available'
      && (!current_check_in || !current_check_out || String(current_check_out) <= String(current_check_in))) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Pick valid check-in and check-out dates before changing the availability' });
    }
    const { rows: bookings } = await client.query(
      `SELECT 1 FROM bookings
       WHERE room_id=$1 AND status IN ('pending','accepted') AND check_out >= CURRENT_DATE
       LIMIT 1`,
      [roomId]
    );
    if (bookings[0] && (status !== undefined || current_check_in !== undefined || current_check_out !== undefined)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Availability and booking dates cannot be changed while the room has an active booking' });
    }
    const { rows } = bookings[0]
      ? await client.query(
        `UPDATE rooms SET pending_bed_type=$1, pending_price=$2, pending_room_number=$3
         WHERE room_id=$4 RETURNING *`,
        [bed_type, price, nextNumber, roomId]
      )
      : await client.query(
        `UPDATE rooms SET bed_type=$1, price=$2, status=$3,
         room_number=$4,
         pending_room_number=NULL, pending_bed_type=NULL, pending_price=NULL,
         current_check_in=CASE WHEN $3::room_status='available' THEN NULL ELSE COALESCE($5::date, current_check_in) END,
         current_check_out=CASE WHEN $3::room_status='available' THEN NULL ELSE COALESCE($6::date, current_check_out) END
         WHERE room_id=$7 RETURNING *`,
        [bed_type, price, status ?? rooms[0].status, nextNumber, current_check_in ?? null, current_check_out ?? null, roomId]
      );
    await client.query('COMMIT');
    res.json(rows[0]);
  } catch (e) {
    try { await client?.query('ROLLBACK'); } catch {}
    res.status(400).json({ error: 'Failed to update room' });
  } finally {
    client?.release();
  }
});

// Workers management
router.get('/hotel/:hotelId/workers', async (req, res) => {
  const { hotelId } = req.params;
  const hid = parseInt(hotelId, 10);
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  const { rows } = await pool.query('SELECT w.*, u.full_name, u.email FROM hotel_workers w JOIN users u ON w.user_id = u.user_id WHERE w.hotel_id=$1', [hid]);
  res.json(rows);
});
router.post('/hotel/:hotelId/workers', async (req, res) => {
  const { hotelId } = req.params;
  const hid = parseInt(hotelId, 10);
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  const { email, role, salary } = req.body; // owner creates worker account by worker email
  try {
    const userRes = await pool.query('SELECT user_id, role as user_role FROM users WHERE email=$1', [email]);
    const found = userRes.rows[0];
    if (!found) return res.status(404).json({ error: 'Worker email not found' });
    if (found.user_role !== 'worker') return res.status(400).json({ error: 'Email is not registered as worker' });
    const { rows } = await pool.query('INSERT INTO hotel_workers (hotel_id, user_id, role, salary) VALUES ($1,$2,$3,$4) RETURNING *', [hid, found.user_id, role, salary]);
    res.json(rows[0]);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Vacancies CRUD
router.get('/hotel/:hotelId/vacancies', async (req, res) => {
  const { hotelId } = req.params;
  const hid = parseInt(hotelId, 10);
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  await pool.query('DELETE FROM vacancies WHERE deadline IS NOT NULL AND deadline < CURRENT_DATE');
  const { rows } = await pool.query('SELECT * FROM vacancies WHERE hotel_id=$1 ORDER BY vacancy_id DESC', [hid]);
  res.json(rows);
});
router.post('/hotel/:hotelId/vacancies', async (req, res) => {
  const { hotelId } = req.params;
  const hid = parseInt(hotelId, 10);
  if (!Number.isInteger(hid)) return res.status(400).json({ error: 'Invalid hotelId' });
  const { role, salary, shift, qualifications, deadline } = req.body;
  const { rows } = await pool.query('INSERT INTO vacancies (hotel_id, role, salary, shift, qualifications, deadline) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *', [hid, role, salary, shift, qualifications, deadline]);
  res.json(rows[0]);
});

// Create hotel after owner signup
// Moved here to centralize owner routes validation
router.post('/hotel', async (req, res) => {
  try {
    const { name, address, tax_vat, contact, opening_hours, policies } = req.body;
    const ownerId = req.user.userId;
    if (!name || !address) {
      return res.status(400).json({ error: 'Name and address are required' });
    }

    const existing = await pool.query('SELECT hotel_id FROM hotels WHERE owner_id=$1 LIMIT 1', [ownerId]);
    if (existing.rows[0]) {
      return res.status(409).json({ error: 'This owner already has a hotel', hotel_id: existing.rows[0].hotel_id });
    }

    const { rows } = await pool.query(
      'INSERT INTO hotels (owner_id, name, address, contact) VALUES ($1,$2,$3,$4) RETURNING hotel_id',
      [ownerId, name, address, contact || null]
    );
    const hotelId = rows[0].hotel_id;

    await pool.query('CREATE TABLE IF NOT EXISTS hotel_meta (hotel_id INT PRIMARY KEY REFERENCES hotels(hotel_id) ON DELETE CASCADE, tax_vat VARCHAR(50), opening_hours TEXT, policies TEXT)');
    await pool.query('INSERT INTO hotel_meta (hotel_id, tax_vat, opening_hours, policies) VALUES ($1,$2,$3,$4)', [hotelId, tax_vat || null, opening_hours || null, policies || null]);

    res.json({ hotel_id: hotelId });
  } catch (e) {
    console.error('Create hotel error:', e);
    res.status(400).json({ error: 'Failed to create hotel' });
  }
});

export default router;
