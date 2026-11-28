import crypto from 'crypto';
import { pool } from './db.js';

export const RESET_TTL_MINUTES = 15;
export const MAX_CODE_ATTEMPTS = 5;

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function safeEqualHex(a, b) {
  const left = Buffer.from(String(a), 'hex');
  const right = Buffer.from(String(b), 'hex');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function newResetToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function newResetCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

export async function initializePasswordResets() {
  await pool.query(`CREATE TABLE IF NOT EXISTS password_resets (
    token_hash CHAR(64) PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    code_hash CHAR(64) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await pool.query('CREATE INDEX IF NOT EXISTS password_resets_user_idx ON password_resets(user_id)');
}
