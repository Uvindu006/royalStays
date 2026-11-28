import express from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../services/db.js';
import { authMiddleware, createSessionToken, revokeSession } from '../services/authMiddleware.js';
import { sendMail } from '../services/mailer.js';
import {
  MAX_CODE_ATTEMPTS,
  RESET_TTL_MINUTES,
  newResetCode,
  newResetToken,
  safeEqualHex,
  sha256,
} from '../services/passwordReset.js';

const router = express.Router();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_SECONDS = 60;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

function createRateLimit(max, message) {
  const attempts = new Map();
  const middleware = (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    const recent = (attempts.get(key) || []).filter(time => now - time < RATE_WINDOW_MS);
    if (recent.length >= max) {
      res.setHeader('Retry-After', String(Math.ceil((RATE_WINDOW_MS - (now - recent[0])) / 1000)));
      return res.status(429).json({ error: message });
    }
    recent.push(now);
    attempts.set(key, recent);
    return next();
  };
  middleware.clear = key => attempts.delete(key);
  return middleware;
}

const loginRateLimit = createRateLimit(10, 'Too many login attempts. Please try again later.');
const forgotRateLimit = createRateLimit(5, 'Too many reset requests. Please try again later.');
const verifyRateLimit = createRateLimit(20, 'Too many verification attempts. Please try again later.');

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

function resetEmail({ name, code, link }) {
  const safeName = escapeHtml(name);
  const text = [
    `Hi ${name},`,
    '',
    'We received a request to reset your RoyalStays password.',
    `Your verification code is: ${code}`,
    '',
    `Click the link below to verify and choose a new password (valid for ${RESET_TTL_MINUTES} minutes):`,
    link,
    '',
    "If you didn't request this, you can ignore this email. Your password will not change.",
  ].join('\n');
  const html = `
  <div style="background:#f4f5f7;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;text-align:center">
      <div style="font-size:22px;font-weight:bold;margin-bottom:8px">RoyalStays</div>
      <p style="font-size:15px;margin:0 0 20px">Hi ${safeName}, use this code to reset your password.</p>
      <div style="font-size:32px;letter-spacing:8px;font-weight:bold;background:#f1f5f9;border-radius:12px;padding:16px;margin:0 0 24px">${code}</div>
      <a href="${escapeHtml(link)}" style="display:inline-block;background:#1e293b;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 32px;border-radius:10px">Verify</a>
      <p style="font-size:13px;color:#64748b;margin:24px 0 0">
        This code and button expire in ${RESET_TTL_MINUTES} minutes.<br>
        If you didn't request a password reset, you can safely ignore this email.
      </p>
    </div>
  </div>`;
  return { text, html };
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
  if (!EMAIL_PATTERN.test(normalizedEmail) || normalizedEmail.length > 254) {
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
    loginRateLimit.clear(req.ip);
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

// Step 1: send a verification code + "Verify" link to a registered email.
router.post('/forgot-password', forgotRateLimit, async (req, res) => {
  const normalizedEmail = String(req.body?.email || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalizedEmail) || normalizedEmail.length > 254) {
    return res.status(400).json({ error: 'Please enter a valid email address' });
  }
  try {
    const { rows } = await pool.query(
      'SELECT user_id, full_name, email FROM users WHERE LOWER(email)=$1',
      [normalizedEmail]
    );
    const user = rows[0];
    if (!user) {
      return res.status(404).json({ error: 'No account with this email', code: 'NO_ACCOUNT' });
    }

    const recent = await pool.query(
      `SELECT 1 FROM password_resets
       WHERE user_id=$1 AND created_at > NOW() - make_interval(secs => $2)`,
      [user.user_id, RESEND_COOLDOWN_SECONDS]
    );
    if (recent.rowCount) {
      return res.status(429).json({ error: 'A code was just sent. Please wait a minute before requesting another.' });
    }

    const token = newResetToken();
    const code = newResetCode();
    await pool.query('DELETE FROM password_resets WHERE user_id=$1 OR expires_at<=NOW()', [user.user_id]);
    await pool.query(
      `INSERT INTO password_resets (token_hash, user_id, code_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + make_interval(mins => $4))`,
      [sha256(token), user.user_id, sha256(code), RESET_TTL_MINUTES]
    );

    const frontendOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
    // Token goes in the URL fragment so it is never sent to servers or leaked via Referer.
    const link = `${frontendOrigin}/reset-password#token=${token}`;
    try {
      await sendMail({
        to: user.email,
        subject: 'Your RoyalStays password reset code',
        ...resetEmail({ name: user.full_name, code, link }),
      });
    } catch (mailError) {
      console.error('Password reset email failed:', mailError);
      await pool.query('DELETE FROM password_resets WHERE token_hash=$1', [sha256(token)]);
      return res.status(502).json({ error: 'Could not send the verification email. Please try again later.' });
    }
    return res.json({ ok: true, email: user.email, expiresInMinutes: RESET_TTL_MINUTES });
  } catch (e) {
    console.error('Forgot password error:', e);
    return res.status(500).json({ error: 'Could not start password reset' });
  }
});

// Step 2: verify either the emailed link token, or the email + 6-digit code.
// Returns a reset token the client uses in step 3.
router.post('/reset-password/verify', verifyRateLimit, async (req, res) => {
  const { token, email, code } = req.body || {};
  try {
    if (token !== undefined) {
      if (!TOKEN_PATTERN.test(String(token))) {
        return res.status(400).json({ error: 'This reset link is invalid or has expired' });
      }
      const { rows } = await pool.query(
        `SELECT u.email FROM password_resets r JOIN users u ON u.user_id=r.user_id
         WHERE r.token_hash=$1 AND r.expires_at>NOW()`,
        [sha256(token)]
      );
      if (!rows[0]) return res.status(400).json({ error: 'This reset link is invalid or has expired' });
      return res.json({ ok: true, email: rows[0].email, token });
    }

    const normalizedEmail = String(email || '').trim().toLowerCase();
    const normalizedCode = String(code || '').trim();
    if (!EMAIL_PATTERN.test(normalizedEmail) || !/^\d{6}$/.test(normalizedCode)) {
      return res.status(400).json({ error: 'Enter the 6-digit code from your email' });
    }
    const { rows } = await pool.query(
      `SELECT r.token_hash, r.code_hash, r.attempts, u.email FROM password_resets r
       JOIN users u ON u.user_id=r.user_id
       WHERE LOWER(u.email)=$1 AND r.expires_at>NOW()
       ORDER BY r.created_at DESC LIMIT 1`,
      [normalizedEmail]
    );
    const reset = rows[0];
    if (!reset) {
      return res.status(400).json({ error: 'This code has expired. Please request a new one.' });
    }
    if (!safeEqualHex(sha256(normalizedCode), reset.code_hash)) {
      const attempts = reset.attempts + 1;
      if (attempts >= MAX_CODE_ATTEMPTS) {
        await pool.query('DELETE FROM password_resets WHERE token_hash=$1', [reset.token_hash]);
        return res.status(400).json({ error: 'Too many incorrect attempts. Please request a new code.' });
      }
      await pool.query('UPDATE password_resets SET attempts=$2 WHERE token_hash=$1', [reset.token_hash, attempts]);
      const left = MAX_CODE_ATTEMPTS - attempts;
      return res.status(400).json({ error: `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} left.` });
    }

    // Code is correct: rotate to a fresh token so only this client can finish the reset.
    const freshToken = newResetToken();
    await pool.query(
      'UPDATE password_resets SET token_hash=$2 WHERE token_hash=$1',
      [reset.token_hash, sha256(freshToken)]
    );
    return res.json({ ok: true, email: reset.email, token: freshToken });
  } catch (e) {
    console.error('Verify reset error:', e);
    return res.status(500).json({ error: 'Verification failed' });
  }
});

// Step 3: set the new password. Signs the user out everywhere.
router.post('/reset-password', verifyRateLimit, async (req, res) => {
  const token = String(req.body?.token || '');
  const passStr = String(req.body?.password ?? '');
  if (!TOKEN_PATTERN.test(token)) {
    return res.status(400).json({ error: 'This reset link is invalid or has expired' });
  }
  if (!passStr) {
    return res.status(400).json({ error: 'Please enter a new password' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT r.user_id, u.email, u.full_name FROM password_resets r
       JOIN users u ON u.user_id=r.user_id
       WHERE r.token_hash=$1 AND r.expires_at>NOW()
       FOR UPDATE OF r`,
      [sha256(token)]
    );
    const reset = rows[0];
    if (!reset) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'This reset link is invalid or has expired' });
    }
    const hash = await bcrypt.hash(passStr, 10);
    await client.query('UPDATE users SET password_hash=$1 WHERE user_id=$2', [hash, reset.user_id]);
    await client.query('DELETE FROM password_resets WHERE user_id=$1', [reset.user_id]);
    await client.query('DELETE FROM auth_sessions WHERE user_id=$1', [reset.user_id]);
    await client.query('COMMIT');

    sendMail({
      to: reset.email,
      subject: 'Your RoyalStays password was changed',
      text: `Hi ${reset.full_name},\n\nYour RoyalStays password was just changed. If this wasn't you, reset your password immediately.`,
    }).catch(err => console.error('Password changed notice failed:', err));

    return res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Reset password error:', e);
    return res.status(500).json({ error: 'Could not reset password' });
  } finally {
    client.release();
  }
});

// Owner completes hotel details after signup
// Moved to owner routes with validation

export default router;
