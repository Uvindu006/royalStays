import crypto from 'crypto';
import { pool } from './db.js';

const SESSION_TTL_SECONDS = 8 * 60 * 60;

function tokenHash(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function initializeAuthSessions() {
  await pool.query(`CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
  )`);
}

export async function createSessionToken(user) {
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query('DELETE FROM auth_sessions WHERE expires_at<=NOW()');
  await pool.query(
    'INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES ($1,$2,$3)',
    [tokenHash(token), user.user_id, new Date(Date.now() + SESSION_TTL_SECONDS * 1000)]
  );
  return token;
}

export async function revokeSession(sessionHash) {
  await pool.query('DELETE FROM auth_sessions WHERE token_hash=$1', [sessionHash]);
}

export const authMiddleware = (roles = []) => async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token || !/^[0-9a-f]{64}$/.test(token)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const sessionHash = tokenHash(token);
    const { rows } = await pool.query(
      `SELECT u.user_id, u.role FROM auth_sessions s
       JOIN users u ON u.user_id=s.user_id
       WHERE s.token_hash=$1 AND s.expires_at>NOW()`,
      [sessionHash]
    );
    const currentUser = rows[0];
    if (!currentUser) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (roles.length && !roles.includes(currentUser.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    req.user = { userId: currentUser.user_id, role: currentUser.role, sessionHash };
    return next();
  } catch (error) {
    console.error('Session lookup failed:', error);
    return res.status(500).json({ error: 'Session check failed' });
  }
};
