<<<<<<< HEAD
=======

>>>>>>> 07a4a34495af2c2f613a004ee7d2253f666f8796
# RoyalStays

Full-stack hotel management system (React + Node.js + PostgreSQL).

## Prerequisites
- Node.js 18+
- PostgreSQL 14+

## Setup
1. Create `.env` files using the examples.
   For the backend, copy `backend/.env.example` to `backend/.env` and set the
   database connection. Login sessions are stored in PostgreSQL.
2. Run commands below.

### Backend
```
cd backend
npm install
npm run dev
```
Backend runs on `http://localhost:4000`.
Each browser tab keeps its own eight-hour login session. Open a fresh tab to
sign in to another role; refreshing or signing out in one tab does not switch
or end another tab's session.
After upgrading from the shared-cookie version, restart the backend and sign
in again in each tab once.

### Frontend
```
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

## Database
Use `db.sql` to initialize schema in PostgreSQL.

## Structure
- `backend/` Express API
- `frontend/` React app (Vite)
