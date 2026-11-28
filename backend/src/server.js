import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import ownerRoutes from './routes/owner.js';
import workerRoutes from './routes/worker.js';
import customerRoutes from './routes/customer.js';
import { pool } from './services/db.js';
import { initializeRoomTerms } from './services/roomTerms.js';
import { authMiddleware, initializeAuthSessions } from './services/authMiddleware.js';
import { initializePasswordResets } from './services/passwordReset.js';
import { mailConfigured } from './services/mailer.js';

dotenv.config();

const app = express();
const frontendOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
app.use(cors({ origin: frontendOrigin }));
app.use(express.json());
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && origin !== frontendOrigin) {
    return res.status(403).json({ error: 'Invalid request origin' });
  }
  return next();
});

app.get('/api/health', async (req, res) => {
  try {
    const r = await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/owner', authMiddleware(['owner']), ownerRoutes);
app.use('/api/worker', authMiddleware(['worker']), workerRoutes);
app.use('/api/customer', authMiddleware(['customer']), customerRoutes);

const PORT = process.env.PORT || 4000;
await initializeAuthSessions();
await initializePasswordResets();
await initializeRoomTerms();
if (!mailConfigured) {
  console.warn('SMTP not configured: password reset emails will be printed to this console instead of sent.');
}
app.listen(PORT, () => console.log(`Backend listening on ${PORT}`));
