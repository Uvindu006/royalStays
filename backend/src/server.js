import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import ownerRoutes from './routes/owner.js';
import workerRoutes from './routes/worker.js';
import customerRoutes from './routes/customer.js';
import { pool } from './services/db.js';

dotenv.config();

const app = express();
app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    const r = await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.use('/api/auth', authRoutes);
// Temporarily disable JWT-based role guard; allow open access during early dev
app.use('/api/owner', ownerRoutes);
app.use('/api/worker', workerRoutes);
app.use('/api/customer', customerRoutes);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Backend listening on ${PORT}`));
