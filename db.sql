
DROP DATABASE IF EXISTS royalStays;
create database royalStays;

\c royalStays;

-- User roles
CREATE TYPE user_role AS ENUM ('owner', 'worker', 'customer');

-- Room status
CREATE TYPE room_status AS ENUM ('available', 'booked', 'occupied', 'cleaning');

-- Food item status
CREATE TYPE food_status AS ENUM ('available', 'sold_out');

-- Booking status
CREATE TYPE booking_status AS ENUM ('pending', 'paid', 'cancelled');

-- Order status
CREATE TYPE order_status AS ENUM ('pending', 'paid', 'cancelled');



-- create tables
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(120) UNIQUE NOT NULL,
    contact VARCHAR(20),
    password_hash TEXT NOT NULL,
    role user_role NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE auth_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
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
    hotel_id SERIAL PRIMARY KEY,
    owner_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    address TEXT NOT NULL,
    contact VARCHAR(20),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE rooms (
    room_id INT PRIMARY KEY,
    hotel_id INT REFERENCES hotels(hotel_id) ON DELETE CASCADE,
    room_number INT NOT NULL,
    bed_type VARCHAR(50) NOT NULL,
    price NUMERIC(10,2) NOT NULL,
    status room_status DEFAULT 'available',
    CONSTRAINT rooms_hotel_room_unique UNIQUE (hotel_id, room_number),
    CONSTRAINT rooms_id_matches_number CHECK (room_id = room_number)
);

CREATE TABLE food_items (
    food_id SERIAL PRIMARY KEY,
    hotel_id INT REFERENCES hotels(hotel_id) ON DELETE CASCADE,
    food_name VARCHAR(100) NOT NULL,
    price NUMERIC(10,2) NOT NULL,
    status food_status DEFAULT 'available'
);

CREATE TABLE bookings (
    booking_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id),
    hotel_id INT REFERENCES hotels(hotel_id),
    room_id INT REFERENCES rooms(room_id),
    check_in DATE NOT NULL,
    check_out DATE NOT NULL,
    total_amount NUMERIC(10,2) NOT NULL,
    status booking_status DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE food_orders (
    order_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id),
    hotel_id INT REFERENCES hotels(hotel_id),
    total_amount NUMERIC(10,2) NOT NULL,
    pickup_method VARCHAR(20) NOT NULL, 
    status order_status DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE food_order_items (
    id SERIAL PRIMARY KEY,
    order_id INT REFERENCES food_orders(order_id) ON DELETE CASCADE,
    food_id INT REFERENCES food_items(food_id),
    quantity INT NOT NULL,
    item_price NUMERIC(10,2) NOT NULL
);

CREATE TABLE hotel_workers (
    worker_id SERIAL PRIMARY KEY,
    hotel_id INT REFERENCES hotels(hotel_id) ON DELETE CASCADE,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL,
    salary NUMERIC(10,2),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE vacancies (
    vacancy_id SERIAL PRIMARY KEY,
    hotel_id INT REFERENCES hotels(hotel_id),
    role VARCHAR(50) NOT NULL,
    salary NUMERIC(10,2),
    shift VARCHAR(50),
    qualifications TEXT,
    deadline DATE NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE applications (
    application_id SERIAL PRIMARY KEY,
    vacancy_id INT REFERENCES vacancies(vacancy_id) ON DELETE CASCADE,
    applicant_name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL,
    contact VARCHAR(20) NOT NULL,
    preferred_shifts VARCHAR(100),
    status VARCHAR(20) DEFAULT 'pending',
    applied_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE payments (
    payment_id SERIAL PRIMARY KEY,
    worker_id INT REFERENCES hotel_workers(worker_id),
    booking_id INT REFERENCES bookings(booking_id),
    order_id INT REFERENCES food_orders(order_id),
    amount NUMERIC(10,2) NOT NULL,
    payment_method VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);


-- create archive tables
CREATE TABLE bookings_archive (LIKE bookings INCLUDING ALL);
CREATE TABLE food_orders_archive (LIKE food_orders INCLUDING ALL);
CREATE TABLE payments_archive (LIKE payments INCLUDING ALL);


-- triggers and functions for archiving
CREATE OR REPLACE FUNCTION move_booking_to_archive()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'paid' THEN
        INSERT INTO bookings_archive SELECT * FROM bookings WHERE booking_id = NEW.booking_id;
        DELETE FROM bookings WHERE booking_id = NEW.booking_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_booking_paid
AFTER UPDATE ON bookings
FOR EACH ROW
WHEN (NEW.status = 'paid')
EXECUTE FUNCTION move_booking_to_archive();


CREATE OR REPLACE FUNCTION move_order_to_archive()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'paid' THEN
        INSERT INTO food_orders_archive SELECT * FROM food_orders WHERE order_id = NEW.order_id;
        DELETE FROM food_orders WHERE order_id = NEW.order_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_order_paid
AFTER UPDATE ON food_orders
FOR EACH ROW
WHEN (NEW.status = 'paid')
EXECUTE FUNCTION move_order_to_archive();


CREATE OR REPLACE FUNCTION move_payment_to_archive()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO payments_archive SELECT * FROM payments WHERE payment_id = NEW.payment_id;
    DELETE FROM payments WHERE payment_id = NEW.payment_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_payment_created
AFTER INSERT ON payments
FOR EACH ROW
EXECUTE FUNCTION move_payment_to_archive();


CREATE OR REPLACE FUNCTION cleanup_archives()
RETURNS VOID AS $$
BEGIN
    DELETE FROM bookings_archive 
    WHERE created_at < NOW() - INTERVAL '400 days';

    DELETE FROM food_orders_archive 
    WHERE created_at < NOW() - INTERVAL '400 days';

    DELETE FROM payments_archive 
    WHERE created_at < NOW() - INTERVAL '400 days';
END;
$$ LANGUAGE plpgsql;


-- schedule daily cleanup job
SELECT cron.schedule(
    'archive_cleanup',
    '0 2 * * *',    -- run daily at 2 AM
    'SELECT cleanup_archives();'
);



-- sample data insertion
INSERT INTO users(full_name, email, contact, password_hash, role) VALUES
('John Owner', 'owner1@mail.com', '0761111111', 'hash1', 'owner'),
('Mike Worker', 'worker1@mail.com', '0772222222', 'hash2', 'worker'),
('Sara Customer', 'customer1@mail.com', '0753333333', 'hash3', 'customer');

INSERT INTO hotels(owner_id, name, address, contact) VALUES
(1, 'Blue Sea Resort', 'Galle', '0911234567'),
(1, 'Hilltop Villa', 'Kandy', '0811236789'),
(1, 'City Comfort Inn', 'Colombo', '0115678900');

INSERT INTO rooms(hotel_id, room_id, room_number, bed_type, price) VALUES
(1, 1, 1, 'Queen', 15000),
(1, 2, 2, 'Twin', 12000),
(2, 1, 1, 'King', 18000);

INSERT INTO food_items(hotel_id, food_name, price) VALUES
(1, 'Fried Rice', 850),
(1, 'Chicken Curry', 950),
(2, 'Noodles', 700);

INSERT INTO bookings(user_id, hotel_id, room_id, check_in, check_out, total_amount) VALUES
(3, 1, 1, '2025-01-10', '2025-01-12', 30000),
(3, 2, 1, '2025-02-14', '2025-02-15', 18000),
(3, 1, 2, '2025-03-01', '2025-03-03', 24000);

INSERT INTO food_orders(user_id, hotel_id, total_amount, pickup_method) VALUES
(3, 1, 1800, 'pickup'),
(3, 2, 700, 'delivery'),
(3, 1, 950, 'pickup');

INSERT INTO hotel_workers(hotel_id, user_id, role, salary) VALUES
(1, 2, 'Chef', 55000),
(2, 2, 'Receptionist', 45000),
(3, 2, 'Server', 40000);

INSERT INTO vacancies(hotel_id, role, salary, shift, qualifications, deadline) VALUES
(1, 'Chef Assistant', 35000, 'Morning', 'Cooking skills', '2025-03-01'),
(2, 'Cleaner', 30000, 'Evening', 'Basic training', '2025-04-01'),
(3, 'Security', 40000, 'Night', 'Experience required', '2025-05-01');

INSERT INTO applications(vacancy_id, applicant_name, email, contact, preferred_shifts) VALUES
(1, 'Nimal Perera', 'nimal@mail.com', '0764444444', 'Morning'),
(2, 'Kamal Silva', 'kamal@mail.com', '0715555555', 'Evening'),
(3, 'Anushka J', 'anushka@mail.com', '0756666666', 'Night');

INSERT INTO payments(worker_id, booking_id, order_id, amount, payment_method) VALUES
(1, 1, NULL, 15000, 'card'),
(2, 2, NULL, 18000, 'online'),
(3, NULL, 1, 1800, 'cash');


