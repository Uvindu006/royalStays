import dotenv from 'dotenv';
dotenv.config();
import pg from 'pg';
const { Pool } = pg;

// Support either DATABASE_URL or discrete DB_/PG* vars, default port 5433 per project
const connectionString = process.env.DATABASE_URL || (
  (process.env.DB_USER && process.env.DB_PASSWORD && process.env.DB_HOST && (process.env.DB_PORT || '5433') && process.env.DB_NAME)
    ? `postgres://${encodeURIComponent(process.env.DB_USER)}:${encodeURIComponent(process.env.DB_PASSWORD)}@${process.env.DB_HOST}:${process.env.DB_PORT || '5433'}/${process.env.DB_NAME}`
    : (process.env.PGUSER && process.env.PGPASSWORD && process.env.PGHOST && (process.env.PGPORT || '5433') && process.env.PGDATABASE)
      ? `postgres://${encodeURIComponent(process.env.PGUSER)}:${encodeURIComponent(process.env.PGPASSWORD)}@${process.env.PGHOST}:${process.env.PGPORT || '5433'}/${process.env.PGDATABASE}`
      : undefined
);

export const pool = new Pool(
  connectionString
    ? { connectionString }
    : {
        user: process.env.DB_USER || process.env.PGUSER,
        password: process.env.DB_PASSWORD || process.env.PGPASSWORD,
        host: process.env.DB_HOST || process.env.PGHOST || 'localhost',
        port: Number(process.env.DB_PORT || process.env.PGPORT || 5433),
        database: process.env.DB_NAME || process.env.PGDATABASE,
      }
);
