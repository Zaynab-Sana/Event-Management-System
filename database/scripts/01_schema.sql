-- ============================================================
--  EVENT MANAGEMENT SYSTEM — COMPLETE DATABASE SCHEMA
--  Microsoft SQL Server (SSMS)  |  Fully Fixed & Production-Ready
-- ============================================================

USE master;
GO

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = 'EventManagementDB')
    CREATE DATABASE EventManagementDB;
GO

USE EventManagementDB;
GO

-- ============================================================
-- DROP existing objects (safe re-run)
-- ============================================================
IF OBJECT_ID('vw_admin_dashboard','V') IS NOT NULL DROP VIEW vw_admin_dashboard;
IF OBJECT_ID('vw_events_full','V')     IS NOT NULL DROP VIEW vw_events_full;
IF OBJECT_ID('vw_bookings_detail','V') IS NOT NULL DROP VIEW vw_bookings_detail;
GO

-- ============================================================
-- 1. ROLES
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='roles')
CREATE TABLE roles (
    role_id    INT IDENTITY(1,1) PRIMARY KEY,
    role_name  VARCHAR(50)  NOT NULL UNIQUE,
    created_at DATETIME2    NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- 2. USERS
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='users')
CREATE TABLE users (
    user_id        INT IDENTITY(1,1) PRIMARY KEY,
    role_id        INT           NOT NULL,
    full_name      NVARCHAR(150) NOT NULL,
    email          VARCHAR(255)  NOT NULL UNIQUE,
    password_hash  VARCHAR(255)  NOT NULL,
    phone          VARCHAR(20)   NULL,
    avatar_url     VARCHAR(500)  NULL,
    is_active      BIT           NOT NULL DEFAULT 1,
    email_verified BIT           NOT NULL DEFAULT 0,
    created_at     DATETIME2     NOT NULL DEFAULT GETDATE(),
    updated_at     DATETIME2     NOT NULL DEFAULT GETDATE(),
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(role_id)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_users_email')
    CREATE INDEX idx_users_email ON users(email);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_users_role')
    CREATE INDEX idx_users_role  ON users(role_id);
GO

-- ============================================================
-- 3. EVENT CATEGORIES
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='event_categories')
CREATE TABLE event_categories (
    category_id INT IDENTITY(1,1) PRIMARY KEY,
    name        NVARCHAR(100) NOT NULL UNIQUE,
    description NVARCHAR(500) NULL,
    icon_url    VARCHAR(500)  NULL,
    created_at  DATETIME2     NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================
-- 4. VENUES
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='venues')
CREATE TABLE venues (
    venue_id   INT IDENTITY(1,1) PRIMARY KEY,
    name       NVARCHAR(200) NOT NULL,
    address    NVARCHAR(500) NOT NULL,
    city       NVARCHAR(100) NOT NULL,
    country    NVARCHAR(100) NOT NULL DEFAULT 'Pakistan',
    capacity   INT           NOT NULL CHECK (capacity > 0),
    latitude   DECIMAL(9,6)  NULL,
    longitude  DECIMAL(9,6)  NULL,
    is_online  BIT           NOT NULL DEFAULT 0,
    created_at DATETIME2     NOT NULL DEFAULT GETDATE()
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_venues_city')
    CREATE INDEX idx_venues_city ON venues(city);
GO

-- ============================================================
-- 5. EVENTS
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='events')
CREATE TABLE events (
    event_id        INT IDENTITY(1,1) PRIMARY KEY,
    organizer_id    INT            NOT NULL,
    category_id     INT            NOT NULL,
    venue_id        INT            NOT NULL,
    title           NVARCHAR(300)  NOT NULL,
    slug            VARCHAR(350)   NOT NULL UNIQUE,
    description     NVARCHAR(MAX)  NULL,
    banner_url      VARCHAR(500)   NULL,
    start_datetime  DATETIME2      NOT NULL,
    end_datetime    DATETIME2      NOT NULL,
    ticket_price    DECIMAL(10,2)  NOT NULL DEFAULT 0.00 CHECK (ticket_price >= 0),
    total_seats     INT            NOT NULL CHECK (total_seats > 0),
    available_seats INT            NOT NULL,
    status          VARCHAR(20)    NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft','published','upcoming','ongoing','completed','cancelled')),
    is_free         AS (CASE WHEN ticket_price = 0 THEN 1 ELSE 0 END) PERSISTED,
    created_at      DATETIME2      NOT NULL DEFAULT GETDATE(),
    updated_at      DATETIME2      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT fk_events_organizer FOREIGN KEY (organizer_id) REFERENCES users(user_id),
    CONSTRAINT fk_events_category  FOREIGN KEY (category_id)  REFERENCES event_categories(category_id),
    CONSTRAINT fk_events_venue     FOREIGN KEY (venue_id)     REFERENCES venues(venue_id),
    CONSTRAINT chk_event_dates     CHECK (end_datetime > start_datetime),
    CONSTRAINT chk_available_seats CHECK (available_seats >= 0 AND available_seats <= total_seats)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_events_organizer')
    CREATE INDEX idx_events_organizer ON events(organizer_id);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_events_category')
    CREATE INDEX idx_events_category  ON events(category_id);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_events_status')
    CREATE INDEX idx_events_status    ON events(status);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_events_start')
    CREATE INDEX idx_events_start     ON events(start_datetime);
GO

-- ============================================================
-- 6. EVENT SESSIONS (NEW — multiple sessions per event, max 30 min each)
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='event_sessions')
CREATE TABLE event_sessions (
    session_id      INT IDENTITY(1,1) PRIMARY KEY,
    event_id        INT            NOT NULL,
    title           NVARCHAR(200)  NOT NULL,
    speaker_name    NVARCHAR(150)  NULL,
    description     NVARCHAR(1000) NULL,
    start_time      DATETIME2      NOT NULL,
    end_time        DATETIME2      NOT NULL,
    duration_minutes AS (DATEDIFF(MINUTE, start_time, end_time)) PERSISTED,
    room            NVARCHAR(100)  NULL,
    created_at      DATETIME2      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT fk_sessions_event FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE,
    CONSTRAINT chk_session_times CHECK (end_time > start_time),
    CONSTRAINT chk_session_duration CHECK (DATEDIFF(MINUTE, start_time, end_time) <= 30)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_sessions_event')
    CREATE INDEX idx_sessions_event ON event_sessions(event_id);
GO

-- ============================================================
-- 7. TICKETS
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='tickets')
CREATE TABLE tickets (
    ticket_id    INT IDENTITY(1,1) PRIMARY KEY,
    event_id     INT            NOT NULL,
    ticket_type  VARCHAR(100)   NOT NULL DEFAULT 'General',
    price        DECIMAL(10,2)  NOT NULL DEFAULT 0.00,
    quantity     INT            NOT NULL CHECK (quantity > 0),
    sold         INT            NOT NULL DEFAULT 0,
    valid_from   DATETIME2      NULL,
    valid_until  DATETIME2      NULL,
    created_at   DATETIME2      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT fk_tickets_event FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_tickets_event')
    CREATE INDEX idx_tickets_event ON tickets(event_id);
GO

-- ============================================================
-- 8. BOOKINGS
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='bookings')
CREATE TABLE bookings (
    booking_id          INT IDENTITY(1,1) PRIMARY KEY,
    user_id             INT            NOT NULL,
    event_id            INT            NOT NULL,
    ticket_id           INT            NOT NULL,
    booking_ref         VARCHAR(20)    NOT NULL UNIQUE,
    quantity            INT            NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price          DECIMAL(10,2)  NOT NULL,
    total_amount        DECIMAL(10,2)  NOT NULL,
    status              VARCHAR(20)    NOT NULL DEFAULT 'confirmed'
                            CHECK (status IN ('confirmed','cancelled','attended','refunded')),
    payment_status      VARCHAR(20)    NOT NULL DEFAULT 'pending'
                            CHECK (payment_status IN ('pending','completed','failed','refunded')),
    booked_at           DATETIME2      NOT NULL DEFAULT GETDATE(),
    cancelled_at        DATETIME2      NULL,
    cancellation_reason NVARCHAR(500)  NULL,
    CONSTRAINT fk_bookings_user   FOREIGN KEY (user_id)   REFERENCES users(user_id),
    CONSTRAINT fk_bookings_event  FOREIGN KEY (event_id)  REFERENCES events(event_id),
    CONSTRAINT fk_bookings_ticket FOREIGN KEY (ticket_id) REFERENCES tickets(ticket_id)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_bookings_user')
    CREATE INDEX idx_bookings_user  ON bookings(user_id);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_bookings_event')
    CREATE INDEX idx_bookings_event ON bookings(event_id);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_bookings_ref')
    CREATE INDEX idx_bookings_ref   ON bookings(booking_ref);
GO

-- ============================================================
-- 9. PAYMENTS
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='payments')
CREATE TABLE payments (
    payment_id     INT IDENTITY(1,1) PRIMARY KEY,
    booking_id     INT            NOT NULL UNIQUE,
    user_id        INT            NOT NULL,
    amount         DECIMAL(10,2)  NOT NULL,
    currency       VARCHAR(10)    NOT NULL DEFAULT 'PKR',
    method         VARCHAR(50)    NOT NULL DEFAULT 'cash'
                       CHECK (method IN ('card','bank_transfer','easypaisa','jazzcash','cash')),
    status         VARCHAR(20)    NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending','completed','failed','refunded')),
    transaction_id VARCHAR(200)   NULL,
    paid_at        DATETIME2      NULL,
    created_at     DATETIME2      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id),
    CONSTRAINT fk_payments_user    FOREIGN KEY (user_id)    REFERENCES users(user_id)
);
GO

-- ============================================================
-- 10. REVIEWS
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='reviews')
CREATE TABLE reviews (
    review_id   INT IDENTITY(1,1) PRIMARY KEY,
    event_id    INT            NOT NULL,
    user_id     INT            NOT NULL,
    booking_id  INT            NOT NULL,
    rating      TINYINT        NOT NULL CHECK (rating BETWEEN 1 AND 5),
    review_text NVARCHAR(2000) NULL,
    is_approved BIT            NOT NULL DEFAULT 0,
    created_at  DATETIME2      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT fk_reviews_event   FOREIGN KEY (event_id)   REFERENCES events(event_id),
    CONSTRAINT fk_reviews_user    FOREIGN KEY (user_id)    REFERENCES users(user_id),
    CONSTRAINT fk_reviews_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id),
    CONSTRAINT uq_review_booking  UNIQUE (booking_id)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_reviews_event')
    CREATE INDEX idx_reviews_event ON reviews(event_id);
GO

-- ============================================================
-- 11. NOTIFICATIONS
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='notifications')
CREATE TABLE notifications (
    notification_id INT IDENTITY(1,1) PRIMARY KEY,
    user_id         INT            NOT NULL,
    title           NVARCHAR(200)  NOT NULL,
    message         NVARCHAR(1000) NOT NULL,
    type            VARCHAR(50)    NOT NULL DEFAULT 'system'
                        CHECK (type IN ('booking_confirmation','event_reminder','cancellation','waitlist','payment','system')),
    is_read         BIT            NOT NULL DEFAULT 0,
    related_id      INT            NULL,
    related_type    VARCHAR(50)    NULL,
    created_at      DATETIME2      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_notifications_user')
    CREATE INDEX idx_notifications_user   ON notifications(user_id);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_notifications_unread')
    CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read);
GO

-- ============================================================
-- 12. AUDIT LOGS
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name='audit_logs')
CREATE TABLE audit_logs (
    log_id     BIGINT IDENTITY(1,1) PRIMARY KEY,
    user_id    INT            NULL,
    action     VARCHAR(100)   NOT NULL,
    table_name VARCHAR(100)   NOT NULL,
    record_id  INT            NULL,
    old_values NVARCHAR(MAX)  NULL,
    new_values NVARCHAR(MAX)  NULL,
    ip_address VARCHAR(45)    NULL,
    created_at DATETIME2      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(user_id)
);
GO

-- ============================================================
-- VIEWS
-- ============================================================

-- Full event details view
CREATE VIEW vw_events_full AS
SELECT
    e.event_id,
    e.title,
    e.slug,
    e.description,
    e.banner_url,
    e.start_datetime,
    e.end_datetime,
    e.ticket_price,
    e.total_seats,
    e.available_seats,
    e.status,
    e.is_free,
    e.created_at,
    e.updated_at,
    e.organizer_id,
    e.category_id,
    e.venue_id,
    ec.name        AS category_name,
    v.name         AS venue_name,
    v.address      AS venue_address,
    v.city,
    v.is_online,
    u.full_name    AS organizer_name,
    u.email        AS organizer_email,
    u.avatar_url   AS organizer_avatar,
    ISNULL(AVG(CAST(rv.rating AS FLOAT)), 0)  AS avg_rating,
    COUNT(DISTINCT rv.review_id)              AS review_count,
    COUNT(DISTINCT b.booking_id)              AS total_bookings,
    ISNULL(SUM(CASE WHEN b.status='confirmed' THEN b.total_amount ELSE 0 END), 0) AS total_revenue
FROM events e
INNER JOIN event_categories ec ON ec.category_id = e.category_id
INNER JOIN venues v             ON v.venue_id     = e.venue_id
INNER JOIN users u              ON u.user_id      = e.organizer_id
LEFT  JOIN reviews rv           ON rv.event_id    = e.event_id AND rv.is_approved = 1
LEFT  JOIN bookings b           ON b.event_id     = e.event_id
GROUP BY
    e.event_id, e.title, e.slug, e.description, e.banner_url,
    e.start_datetime, e.end_datetime, e.ticket_price, e.total_seats,
    e.available_seats, e.status, e.is_free, e.created_at, e.updated_at,
    e.organizer_id, e.category_id, e.venue_id,
    ec.name, v.name, v.address, v.city, v.is_online,
    u.full_name, u.email, u.avatar_url;
GO

-- Booking detail view
CREATE VIEW vw_bookings_detail AS
SELECT
    b.booking_id,
    b.booking_ref,
    b.quantity,
    b.unit_price,
    b.total_amount,
    b.status        AS booking_status,
    b.payment_status,
    b.booked_at,
    b.cancelled_at,
    b.cancellation_reason,
    b.user_id,
    b.event_id,
    b.ticket_id,
    u.full_name     AS attendee_name,
    u.email         AS attendee_email,
    u.phone         AS attendee_phone,
    e.title         AS event_title,
    e.start_datetime,
    e.end_datetime,
    e.status        AS event_status,
    v.name          AS venue_name,
    v.city,
    v.is_online,
    t.ticket_type,
    t.price         AS ticket_price
FROM bookings b
INNER JOIN users    u ON u.user_id   = b.user_id
INNER JOIN events   e ON e.event_id  = b.event_id
INNER JOIN venues   v ON v.venue_id  = e.venue_id
INNER JOIN tickets  t ON t.ticket_id = b.ticket_id;
GO

-- Admin dashboard aggregation view
CREATE VIEW vw_admin_dashboard AS
SELECT
    (SELECT COUNT(*) FROM users)                                           AS total_users,
    (SELECT COUNT(*) FROM events)                                          AS total_events,
    (SELECT COUNT(*) FROM events WHERE status IN ('published','upcoming')) AS published_events,
    (SELECT COUNT(*) FROM events WHERE status = 'upcoming')               AS upcoming_events,
    (SELECT COUNT(*) FROM events WHERE status = 'ongoing')                AS ongoing_events,
    (SELECT COUNT(*) FROM events WHERE status = 'completed')              AS completed_events,
    (SELECT COUNT(*) FROM bookings WHERE status = 'confirmed')            AS total_bookings,
    (SELECT ISNULL(SUM(total_amount),0) FROM bookings WHERE status='confirmed') AS total_revenue,
    (SELECT COUNT(*) FROM users WHERE CAST(created_at AS DATE) = CAST(GETDATE() AS DATE)) AS new_users_today,
    (SELECT COUNT(*) FROM bookings WHERE CAST(booked_at AS DATE) = CAST(GETDATE() AS DATE)) AS bookings_today;
GO

PRINT 'Schema + Views created successfully.';
GO

-- ============================================================
-- SEED DATA
-- ============================================================
SET IDENTITY_INSERT roles ON;
IF NOT EXISTS (SELECT 1 FROM roles WHERE role_name='Admin')
    INSERT INTO roles (role_id, role_name) VALUES (1,'Admin'),(2,'Organizer'),(3,'Attendee');
SET IDENTITY_INSERT roles OFF;
GO

IF NOT EXISTS (SELECT 1 FROM event_categories WHERE name='Conference')
INSERT INTO event_categories (name, description) VALUES
('Conference',  'Professional conferences and summits'),
('Workshop',    'Hands-on learning sessions'),
('Concert',     'Music and live performances'),
('Sports',      'Sporting events and tournaments'),
('Networking',  'Professional networking events'),
('Seminar',     'Educational seminars and talks'),
('Exhibition',  'Art, trade and cultural exhibitions'),
('Hackathon',   'Coding and innovation challenges'),
('Webinar',     'Online seminars and presentations'),
('Festival',    'Cultural and community festivals');
GO

IF NOT EXISTS (SELECT 1 FROM venues WHERE name='Lahore Expo Center')
INSERT INTO venues (name, address, city, capacity, is_online) VALUES
('Lahore Expo Center',   'Johar Town, Lahore',         'Lahore',    5000, 0),
('LUMS Auditorium',      'DHA, Lahore',                'Lahore',     800, 0),
('NED University Hall',  'University Road, Karachi',   'Karachi',   1200, 0),
('Islamabad Convention', 'Sector G-5, Islamabad',      'Islamabad', 3000, 0),
('Online Platform',      'Virtual',                    'Online',   99999, 1),
('Karachi Arts Council', 'M.R. Kiani Road, Karachi',   'Karachi',   2000, 0),
('UET Lahore Hall',      'G.T. Road, Lahore',          'Lahore',    1000, 0);
GO

PRINT 'Seed data inserted.';
GO
