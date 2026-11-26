import express from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../services/db.js';
import { authMiddleware, createSessionToken, revokeSession } from '../services/authMiddleware.js';

const router = express.Router();
const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;

function loginRateLimit(req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const recent = (loginAttempts.get(key) || []).filter(time => now - time < LOGIN_WINDOW_MS);
  if (recent.length >= MAX_LOGIN_ATTEMPTS) {
    res.setHeader('Retry-After', String(Math.ceil((LOGIN_WINDOW_MS - (now - recent[0])) / 1000)));
    return res.status(429).json({ error: 'Too many login attempts. Please try again later.' });
  }
  recent.push(now);
  loginAttempts.set(key, recent);
  return next();
}

router.post('/register', async (req, res) => {
  const { full_name, email, password, role } = req.body || {};
  if (!['owner', 'worker', 'customer'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  const normalizedName = String(full_name || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedName || normalizedName.length > 120) {
    return res.status(400).json({ error: 'A valid full name is required' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
    return res.status(400).json({ error: 'A valid email is required' });
  }
  try {
    const passStr = String(password ?? '');
    if (!passStr || passStr.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    const hash = await bcrypt.hash(passStr, 10);
    const { rows } = await pool.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING user_id, full_name, email, role',
      [normalizedName, normalizedEmail, hash, role]
    );
    const user = rows[0];
    const token = await createSessionToken(user);
    res.json({ user, token });
  } catch (e) {
    console.error('Register error:', e);
    const msg = e?.code === '23505' ? 'Email already registered' : 'Registration failed';
    res.status(400).json({ error: msg });
  }
});

router.post('/login', loginRateLimit, async (req, res) => {
  const { email, password } = req.body || {};
  try {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const { rows } = await pool.query('SELECT * FROM users WHERE LOWER(email)=$1', [normalizedEmail]);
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
    const safeUser = { user_id: user.user_id, full_name: user.full_name, email: user.email, role: user.role };
    loginAttempts.delete(req.ip);
    const token = await createSessionToken(safeUser);
    res.json({ user: safeUser, token });
  } catch (e) {
    // Sanitize error message to avoid exposing internal details
    console.error('Login error:', e);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/me', authMiddleware(), async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT user_id, full_name, email, role FROM users WHERE user_id=$1',
      [req.user.userId]
    );
    const user = rows[0];
    if (!user || user.role !== req.user.role) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    return res.json({ user });
  } catch {
    return res.status(500).json({ error: 'Failed to load session' });
  }
});

router.post('/logout', authMiddleware(), async (req, res) => {
  try {
    await revokeSession(req.user.sessionHash);
    return res.status(204).end();
  } catch {
    return res.status(500).json({ error: 'Logout failed' });
  }
});

// Owner completes hotel details after signup
// Moved to owner routes with validation

export default router;
