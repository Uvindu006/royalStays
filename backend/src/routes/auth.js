import express from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../services/db.js';

const router = express.Router();

router.post('/register', async (req, res) => {
  const { full_name, email, password, role } = req.body;
  if (!['owner', 'worker', 'customer'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  try {
    const passStr = String(password ?? '');
    if (!passStr || passStr.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }
    const hash = await bcrypt.hash(passStr, 10);
    const { rows } = await pool.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING user_id, full_name, email, role',
      [full_name, email, hash, role]
    );
    const user = rows[0];
    // No JWT; return basic user info for session-less frontend handling
    res.json({ user });
  } catch (e) {
    // Log server-side for debugging
    console.error('Register error:', e);
    // Sanitize error for client (remove internal protocol texts)
    let msg = 'Registration failed';
    if (e && e.code === '23505') msg = 'Email already registered';
    else if (e && typeof e.message === 'string') {
      const m = e.message.replace(/SASL:[^\n]*/gi, '').trim();
      if (m) msg = `Registration failed: ${m}`;
    } else if (e && typeof e.detail === 'string') {
      const d = e.detail.replace(/SASL:[^\n]*/gi, '').trim();
      if (d) msg = `Registration failed: ${d}`;
    }
    res.status(400).json({ error: msg });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const hash = user.password_hash;
    if (typeof hash !== 'string' || !hash.startsWith('$2')) {
      // Not a bcrypt hash (likely seed data). Avoid throwing and fail gracefully.
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    let ok = false;
    try {
      ok = await bcrypt.compare(String(password ?? ''), hash);
    } catch {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    // No JWT; return basic user info
    res.json({ user: { user_id: user.user_id, full_name: user.full_name, email: user.email, role: user.role } });
  } catch (e) {
    // Sanitize error message to avoid exposing internal details
    console.error('Login error:', e);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Owner completes hotel details after signup
// Moved to owner routes with validation

export default router;
