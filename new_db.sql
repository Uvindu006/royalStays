-- RoyalStays PostgreSQL database setup
--
-- Run this file with psql while connected to a maintenance database such as
-- "postgres":
--   psql -U postgres -d postgres -f new_db.sql
--
-- The database is created only when it does not already exist. Existing data
-- is never dropped by this script. The backslash commands below are psql
-- commands, so do not run the complete file as one query in pgAdmin.

\set ON_ERROR_STOP on

SELECT 'CREATE DATABASE royalstays'
WHERE NOT EXISTS (
    SELECT 1
    FROM pg_database
    WHERE datname = 'royalstays'
)
\gexec

\connect royalstays

BEGIN;

-- Application enums. These contain every value currently used by the API.
CREATE TYPE user_role AS ENUM (
    'owner',
    'worker',
    'customer'
);

CREATE TYPE room_status AS ENUM (
    'available',
    'pending',
    'booked',
    'occupied',
    'cleaning'
);

CREATE TYPE food_status AS ENUM (
    'available',
    'sold_out'
);

CREATE TYPE booking_status AS ENUM (
    'pending',
    'accepted',
    'paid',
    'cancelled',
    'changed'
);

CREATE TYPE order_status AS ENUM (
    'pending',
    'accepted',
    'paid',
    'cancelled'
);

-- Core accounts and hotel information.
CREATE TABLE users (
    user_id       SERIAL PRIMARY KEY,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(120) NOT NULL UNIQUE,
    contact       VARCHAR(20),
    password_hash TEXT NOT NULL,
    role          user_role NOT NULL,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT users_full_name_not_blank CHECK (btrim(full_name) <> ''),
    CONSTRAINT users_email_not_blank CHECK (btrim(email) <> '')
);

CREATE TABLE auth_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE password_resets (
    token_hash CHAR(64) PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    code_hash  CHAR(64) NOT NULL,
    attempts   INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX password_resets_user_idx ON password_resets(user_id);

CREATE TABLE hotels (
    hotel_id   SERIAL PRIMARY KEY,
    owner_id   INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    name       VARCHAR(120) NOT NULL,
    address    TEXT NOT NULL,
    contact    VARCHAR(20),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT hotels_name_not_blank CHECK (btrim(name) <> ''),
    CONSTRAINT hotels_address_not_blank CHECK (btrim(address) <> '')
);

CREATE TABLE hotel_meta (
    hotel_id      INTEGER PRIMARY KEY REFERENCES hotels(hotel_id) ON DELETE CASCADE,
    tax_vat       VARCHAR(50),
    opening_hours TEXT,
    policies      TEXT
);

CREATE TABLE hotel_photos (
    id       SERIAL PRIMARY KEY,
    hotel_id INTEGER NOT NULL REFERENCES hotels(hotel_id) ON DELETE CASCADE,
    url      TEXT NOT NULL,
    CONSTRAINT hotel_photos_url_not_blank CHECK (btrim(url) <> ''),
    CONSTRAINT hotel_photos_hotel_url_unique UNIQUE (hotel_id, url)
);

-- A room number is unique only within its hotel. room_id is a separate,
-- globally unique and stable internal identifier.
CREATE SEQUENCE rooms_room_id_seq AS INTEGER;

CREATE TABLE rooms (
    room_id          INTEGER PRIMARY KEY,
    hotel_id         INTEGER NOT NULL REFERENCES hotels(hotel_id) ON DELETE CASCADE,
    room_number      INTEGER NOT NULL,
    bed_type         VARCHAR(50) NOT NULL,
    price            NUMERIC(10, 2) NOT NULL,
    status           room_status NOT NULL DEFAULT 'available',
    current_check_in DATE,
    current_check_out DATE,
    CONSTRAINT rooms_hotel_room_number_unique UNIQUE (hotel_id, room_number),
    CONSTRAINT rooms_hotel_room_id_unique UNIQUE (hotel_id, room_id),
    CONSTRAINT rooms_room_number_positive CHECK (room_number > 0),
    CONSTRAINT rooms_bed_type_not_blank CHECK (btrim(bed_type) <> ''),
    CONSTRAINT rooms_price_nonnegative CHECK (price >= 0)
);

ALTER SEQUENCE rooms_room_id_seq OWNED BY rooms.room_id;

-- The current owner API supplies room_number in the room_id field and also
-- tries to change room_id when a room number is edited. This trigger converts
-- inserts to a global ID and keeps that ID immutable, without requiring an API
-- change.
CREATE OR REPLACE FUNCTION maintain_room_identity()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.room_id := nextval('rooms_room_id_seq');
    ELSE
        NEW.room_id := OLD.room_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_rooms_maintain_identity
BEFORE INSERT OR UPDATE OF room_id ON rooms
FOR EACH ROW
EXECUTE FUNCTION maintain_room_identity();

-- Food catalogue and ordering.
CREATE TABLE food_items (
    food_id   SERIAL PRIMARY KEY,
    hotel_id  INTEGER NOT NULL REFERENCES hotels(hotel_id) ON DELETE CASCADE,
    food_name VARCHAR(100) NOT NULL,
    price     NUMERIC(10, 2) NOT NULL,
    status    food_status NOT NULL DEFAULT 'available',
    CONSTRAINT food_items_name_not_blank CHECK (btrim(food_name) <> ''),
    CONSTRAINT food_items_price_nonnegative CHECK (price >= 0)
);

CREATE TABLE food_orders (
    order_id      SERIAL PRIMARY KEY,
    user_id       INTEGER NOT NULL REFERENCES users(user_id),
    hotel_id      INTEGER NOT NULL REFERENCES hotels(hotel_id),
    total_amount  NUMERIC(10, 2) NOT NULL,
    pickup_method VARCHAR(20) NOT NULL,
    status        order_status NOT NULL DEFAULT 'pending',
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT food_orders_total_nonnegative CHECK (total_amount >= 0),
    CONSTRAINT food_orders_pickup_method_not_blank CHECK (btrim(pickup_method) <> '')
);

CREATE TABLE food_order_items (
    id         SERIAL PRIMARY KEY,
    order_id   INTEGER NOT NULL REFERENCES food_orders(order_id) ON DELETE CASCADE,
    food_id    INTEGER NOT NULL REFERENCES food_items(food_id),
    quantity   INTEGER NOT NULL,
    item_price NUMERIC(10, 2) NOT NULL,
    CONSTRAINT food_order_items_quantity_positive CHECK (quantity > 0),
    CONSTRAINT food_order_items_price_nonnegative CHECK (item_price >= 0),
    CONSTRAINT food_order_items_order_food_unique UNIQUE (order_id, food_id)
);

-- Room bookings. The composite foreign key prevents a booking from pairing a
-- hotel with a room that belongs to another hotel.
CREATE TABLE bookings (
    booking_id  SERIAL PRIMARY KEY,
    user_id     INTEGER REFERENCES users(user_id),
    hotel_id    INTEGER NOT NULL,
    room_id     INTEGER NOT NULL,
    check_in    DATE NOT NULL,
    check_out   DATE NOT NULL,
    total_amount NUMERIC(10, 2) NOT NULL,
    status      booking_status NOT NULL DEFAULT 'pending',
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT bookings_hotel_room_fk
        FOREIGN KEY (hotel_id, room_id)
        REFERENCES rooms(hotel_id, room_id),
    CONSTRAINT bookings_dates_valid CHECK (check_out > check_in),
    CONSTRAINT bookings_total_nonnegative CHECK (total_amount >= 0)
);

-- Workers and recruitment.
CREATE TABLE hotel_workers (
    worker_id SERIAL PRIMARY KEY,
    hotel_id  INTEGER NOT NULL REFERENCES hotels(hotel_id) ON DELETE CASCADE,
    user_id   INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    role      VARCHAR(50) NOT NULL,
    salary    NUMERIC(10, 2),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT hotel_workers_role_not_blank CHECK (btrim(role) <> ''),
    CONSTRAINT hotel_workers_salary_nonnegative CHECK (salary IS NULL OR salary >= 0),
    CONSTRAINT hotel_workers_hotel_user_unique UNIQUE (hotel_id, user_id)
);

CREATE TABLE vacancies (
    vacancy_id    SERIAL PRIMARY KEY,
    hotel_id      INTEGER NOT NULL REFERENCES hotels(hotel_id) ON DELETE CASCADE,
    role          VARCHAR(50) NOT NULL,
    salary        NUMERIC(10, 2),
    shift         VARCHAR(50),
    qualifications TEXT,
    deadline      DATE NOT NULL,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT vacancies_role_not_blank CHECK (btrim(role) <> ''),
    CONSTRAINT vacancies_salary_nonnegative CHECK (salary IS NULL OR salary >= 0)
);

CREATE TABLE applications (
    application_id  SERIAL PRIMARY KEY,
    vacancy_id      INTEGER NOT NULL REFERENCES vacancies(vacancy_id) ON DELETE CASCADE,
    applicant_name  VARCHAR(100) NOT NULL,
    email           VARCHAR(120) NOT NULL,
    contact         VARCHAR(20) NOT NULL,
    preferred_shifts VARCHAR(100),
    status          VARCHAR(20) NOT NULL DEFAULT 'pending',
    applied_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT applications_name_not_blank CHECK (btrim(applicant_name) <> ''),
    CONSTRAINT applications_email_not_blank CHECK (btrim(email) <> ''),
    CONSTRAINT applications_contact_not_blank CHECK (btrim(contact) <> '')
);

-- A payment belongs to exactly one worker, booking, or food order. The API
-- currently stores values such as "pending" and "manual" in payment_method,
-- so this column intentionally remains text for compatibility.
CREATE TABLE payments (
    payment_id    SERIAL PRIMARY KEY,
    worker_id     INTEGER REFERENCES hotel_workers(worker_id),
    booking_id    INTEGER REFERENCES bookings(booking_id),
    order_id      INTEGER REFERENCES food_orders(order_id),
    amount        NUMERIC(10, 2) NOT NULL,
    payment_method VARCHAR(20) NOT NULL,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT payments_amount_nonnegative CHECK (amount >= 0),
    CONSTRAINT payments_method_not_blank CHECK (btrim(payment_method) <> ''),
    CONSTRAINT payments_one_subject CHECK (
        num_nonnulls(worker_id, booking_id, order_id) = 1
    )
);

-- Archive tables are defined explicitly so that they do not retain foreign
-- keys to active rows that are intentionally removed after archiving.
CREATE TABLE bookings_archive (
    booking_id   INTEGER PRIMARY KEY,
    user_id      INTEGER,
    hotel_id     INTEGER NOT NULL,
    room_id      INTEGER NOT NULL,
    check_in     DATE NOT NULL,
    check_out    DATE NOT NULL,
    total_amount NUMERIC(10, 2) NOT NULL,
    status       booking_status NOT NULL,
    created_at   TIMESTAMP NOT NULL
);

CREATE TABLE food_orders_archive (
    order_id      INTEGER PRIMARY KEY,
    user_id       INTEGER NOT NULL,
    hotel_id      INTEGER NOT NULL,
    total_amount  NUMERIC(10, 2) NOT NULL,
    pickup_method VARCHAR(20) NOT NULL,
    status        order_status NOT NULL,
    created_at    TIMESTAMP NOT NULL
);

CREATE TABLE food_order_items_archive (
    id         INTEGER PRIMARY KEY,
    order_id   INTEGER NOT NULL REFERENCES food_orders_archive(order_id) ON DELETE CASCADE,
    food_id    INTEGER NOT NULL,
    quantity   INTEGER NOT NULL,
    item_price NUMERIC(10, 2) NOT NULL
);

CREATE TABLE payments_archive (
    payment_id    INTEGER PRIMARY KEY,
    worker_id     INTEGER,
    booking_id    INTEGER,
    order_id      INTEGER,
    amount        NUMERIC(10, 2) NOT NULL,
    payment_method VARCHAR(20) NOT NULL,
    created_at    TIMESTAMP NOT NULL
);

-- Paid bookings and orders are moved out of the active tables. Food order
-- lines are archived before the active order is deleted.
CREATE OR REPLACE FUNCTION move_booking_to_archive()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO bookings_archive (
        booking_id,
        user_id,
        hotel_id,
        room_id,
        check_in,
        check_out,
        total_amount,
        status,
        created_at
    )
    VALUES (
        NEW.booking_id,
        NEW.user_id,
        NEW.hotel_id,
        NEW.room_id,
        NEW.check_in,
        NEW.check_out,
        NEW.total_amount,
        NEW.status,
        NEW.created_at
    );

    DELETE FROM bookings
    WHERE booking_id = NEW.booking_id;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_booking_paid
AFTER UPDATE OF status ON bookings
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'paid')
EXECUTE FUNCTION move_booking_to_archive();

CREATE OR REPLACE FUNCTION move_order_to_archive()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO food_orders_archive (
        order_id,
        user_id,
        hotel_id,
        total_amount,
        pickup_method,
        status,
        created_at
    )
    VALUES (
        NEW.order_id,
        NEW.user_id,
        NEW.hotel_id,
        NEW.total_amount,
        NEW.pickup_method,
        NEW.status,
        NEW.created_at
    );

    INSERT INTO food_order_items_archive (
        id,
        order_id,
        food_id,
        quantity,
        item_price
    )
    SELECT
        id,
        order_id,
        food_id,
        quantity,
        item_price
    FROM food_order_items
    WHERE order_id = NEW.order_id;

    DELETE FROM food_orders
    WHERE order_id = NEW.order_id;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_order_paid
AFTER UPDATE OF status ON food_orders
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'paid')
EXECUTE FUNCTION move_order_to_archive();

-- Existing API behavior expects a newly created payment to be available in
-- payments_archive immediately and checks both active and archive tables.
CREATE OR REPLACE FUNCTION move_payment_to_archive()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO payments_archive (
        payment_id,
        worker_id,
        booking_id,
        order_id,
        amount,
        payment_method,
        created_at
    )
    VALUES (
        NEW.payment_id,
        NEW.worker_id,
        NEW.booking_id,
        NEW.order_id,
        NEW.amount,
        NEW.payment_method,
        NEW.created_at
    );

    DELETE FROM payments
    WHERE payment_id = NEW.payment_id;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_payment_created
AFTER INSERT ON payments
FOR EACH ROW
EXECUTE FUNCTION move_payment_to_archive();

-- Archive maintenance. Call SELECT cleanup_archives(); from an external
-- scheduler. This avoids requiring the optional pg_cron extension.
CREATE OR REPLACE FUNCTION cleanup_archives()
RETURNS VOID AS $$
BEGIN
    DELETE FROM bookings_archive
    WHERE created_at < CURRENT_TIMESTAMP - INTERVAL '400 days';

    DELETE FROM food_orders_archive
    WHERE created_at < CURRENT_TIMESTAMP - INTERVAL '400 days';

    DELETE FROM payments_archive
    WHERE created_at < CURRENT_TIMESTAMP - INTERVAL '400 days';
END;
$$ LANGUAGE plpgsql;

-- Indexes used by the application's filtering, joins, and date lookups.
CREATE INDEX idx_hotels_owner_id
    ON hotels(owner_id);

CREATE INDEX idx_hotel_photos_hotel_id
    ON hotel_photos(hotel_id);

CREATE INDEX idx_rooms_hotel_status
    ON rooms(hotel_id, status);

CREATE INDEX idx_food_items_hotel_status
    ON food_items(hotel_id, status);

CREATE INDEX idx_food_orders_user_status
    ON food_orders(user_id, status);

CREATE INDEX idx_food_orders_hotel_status
    ON food_orders(hotel_id, status);

CREATE INDEX idx_food_order_items_order_id
    ON food_order_items(order_id);

CREATE INDEX idx_bookings_user_status
    ON bookings(user_id, status);

CREATE INDEX idx_bookings_hotel_status_dates
    ON bookings(hotel_id, status, check_in, check_out);

CREATE INDEX idx_bookings_room_dates
    ON bookings(room_id, check_in, check_out);

CREATE INDEX idx_hotel_workers_user_id
    ON hotel_workers(user_id);

CREATE INDEX idx_hotel_workers_hotel_id
    ON hotel_workers(hotel_id);

CREATE INDEX idx_vacancies_hotel_deadline
    ON vacancies(hotel_id, deadline);

CREATE INDEX idx_applications_vacancy_id
    ON applications(vacancy_id);

CREATE INDEX idx_payments_booking_id
    ON payments(booking_id);

CREATE INDEX idx_payments_order_id
    ON payments(order_id);

CREATE INDEX idx_payments_archive_booking_id
    ON payments_archive(booking_id);

CREATE INDEX idx_payments_archive_order_id
    ON payments_archive(order_id);

COMMIT;

-- Optional pg_cron setup (not required by the application):
--   CREATE EXTENSION IF NOT EXISTS pg_cron;
--   SELECT cron.schedule(
--       'royalstays_archive_cleanup',
--       '0 2 * * *',
--       'SELECT cleanup_archives();'
--   );
