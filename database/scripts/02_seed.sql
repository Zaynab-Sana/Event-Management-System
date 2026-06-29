-- ============================================================
--  SEED DATA — Admin, Organizer, Attendee + Sample Events
--  Run AFTER schema and stored procedures
-- ============================================================
USE EventManagementDB;
GO

-- ============================================================
-- USERS
-- Passwords are bcrypt hashes of:
--   admin@eventhub.com     → Admin@123
--   organizer@eventhub.com → Organizer@123
--   user@eventhub.com      → User@123
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM users WHERE email='admin@eventhub.com')
INSERT INTO users (role_id, full_name, email, password_hash, phone, is_active, email_verified)
VALUES
(1, 'System Admin',    'admin@eventhub.com',     '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J8XN2Kye2', '+92-300-0000001', 1, 1),
(2, 'Ali Raza',        'organizer@eventhub.com', '$2a$12$2e3F6R5k9bQz7oN1mJp8.uHx0vC4dGwXs5eTY3nKlBqM8aOi6PrI.', '+92-300-0000002', 1, 1),
(3, 'Sara Ahmed',      'user@eventhub.com',      '$2a$12$5tRuV8K2dLxE0wQ9nMj4.eBm7pA3fIyN1cHZ6sSiXqKoW4gDrPl5.', '+92-300-0000003', 1, 1),
(2, 'Usman Malik',     'usman@eventhub.com',     '$2a$12$2e3F6R5k9bQz7oN1mJp8.uHx0vC4dGwXs5eTY3nKlBqM8aOi6PrI.', '+92-300-0000004', 1, 1),
(3, 'Fatima Khan',     'fatima@eventhub.com',    '$2a$12$5tRuV8K2dLxE0wQ9nMj4.eBm7pA3fIyN1cHZ6sSiXqKoW4gDrPl5.', '+92-300-0000005', 1, 1);
GO

-- ============================================================
-- SAMPLE EVENTS (created by organizer user_id = 2)
-- ============================================================
DECLARE @org1 INT = (SELECT user_id FROM users WHERE email='organizer@eventhub.com');
DECLARE @org2 INT = (SELECT user_id FROM users WHERE email='usman@eventhub.com');

-- Tech Conference
IF NOT EXISTS (SELECT 1 FROM events WHERE title='TechFest Lahore 2025')
BEGIN
    DECLARE @evt1 INT;
    INSERT INTO events (organizer_id, category_id, venue_id, title, slug, description,
                        start_datetime, end_datetime, ticket_price, total_seats, available_seats, status)
    VALUES (@org1, 1, 1,
            'TechFest Lahore 2025',
            'techfest-lahore-2025',
            'Pakistan''s premier technology conference featuring keynotes from industry leaders, workshops on AI, cloud computing, and cybersecurity. Network with 500+ professionals.',
            DATEADD(DAY, 15, GETDATE()), DATEADD(DAY, 15, DATEADD(HOUR, 8, GETDATE())),
            2500.00, 500, 423, 'published');
    SET @evt1 = SCOPE_IDENTITY();
    INSERT INTO tickets (event_id, ticket_type, price, quantity) VALUES (@evt1, 'General',    2500.00, 400);
    INSERT INTO tickets (event_id, ticket_type, price, quantity) VALUES (@evt1, 'VIP',        5000.00, 100);
    INSERT INTO event_sessions (event_id, title, speaker_name, description, start_time, end_time, room)
    VALUES
    (@evt1, 'AI in Pakistan', 'Dr. Noman Khan', 'Overview of AI adoption in local tech industry',
     DATEADD(DAY,15,DATEADD(HOUR,9,GETDATE())), DATEADD(DAY,15,DATEADD(MINUTE,519,GETDATE())), 'Hall A'),
    (@evt1, 'Cloud Architecture', 'Zara Siddiqui', 'Scalable cloud solutions for startups',
     DATEADD(DAY,15,DATEADD(HOUR,10,GETDATE())), DATEADD(DAY,15,DATEADD(MINUTE,580,GETDATE())), 'Hall B');
END;

-- Hackathon
IF NOT EXISTS (SELECT 1 FROM events WHERE title='CodeSprint 48H Hackathon')
BEGIN
    DECLARE @evt2 INT;
    INSERT INTO events (organizer_id, category_id, venue_id, title, slug, description,
                        start_datetime, end_datetime, ticket_price, total_seats, available_seats, status)
    VALUES (@org1, 8, 7,
            'CodeSprint 48H Hackathon',
            'codesprint-48h-hackathon',
            '48-hour coding challenge with prizes worth PKR 500,000. Open to all skill levels. Build solutions for real-world problems in fintech, health, and education sectors.',
            DATEADD(DAY, 30, GETDATE()), DATEADD(DAY, 32, GETDATE()),
            0.00, 200, 178, 'upcoming');
    SET @evt2 = SCOPE_IDENTITY();
    INSERT INTO tickets (event_id, ticket_type, price, quantity) VALUES (@evt2, 'Team (4 members)', 0.00, 200);
END;

-- Online Webinar
IF NOT EXISTS (SELECT 1 FROM events WHERE title='Digital Marketing Mastery Webinar')
BEGIN
    DECLARE @evt3 INT;
    INSERT INTO events (organizer_id, category_id, venue_id, title, slug, description,
                        start_datetime, end_datetime, ticket_price, total_seats, available_seats, status)
    VALUES (@org2, 9, 5,
            'Digital Marketing Mastery Webinar',
            'digital-marketing-mastery-webinar',
            'Learn proven digital marketing strategies: SEO, social media, email campaigns, and paid ads. Interactive Q&A session included.',
            DATEADD(DAY, 7, GETDATE()), DATEADD(DAY, 7, DATEADD(HOUR, 2, GETDATE())),
            500.00, 1000, 756, 'published');
    SET @evt3 = SCOPE_IDENTITY();
    INSERT INTO tickets (event_id, ticket_type, price, quantity) VALUES (@evt3, 'Standard', 500.00, 800);
    INSERT INTO tickets (event_id, ticket_type, price, quantity) VALUES (@evt3, 'Premium',  1200.00, 200);
END;

-- Music Concert
IF NOT EXISTS (SELECT 1 FROM events WHERE title='Karachi Music Night 2025')
BEGIN
    DECLARE @evt4 INT;
    INSERT INTO events (organizer_id, category_id, venue_id, title, slug, description,
                        start_datetime, end_datetime, ticket_price, total_seats, available_seats, status)
    VALUES (@org2, 3, 6,
            'Karachi Music Night 2025',
            'karachi-music-night-2025',
            'An unforgettable evening of live music featuring top Pakistani artists. Enjoy a spectacular show with family and friends at Karachi Arts Council.',
            DATEADD(DAY, 20, GETDATE()), DATEADD(DAY, 20, DATEADD(HOUR, 4, GETDATE())),
            1500.00, 2000, 1342, 'published');
    SET @evt4 = SCOPE_IDENTITY();
    INSERT INTO tickets (event_id, ticket_type, price, quantity) VALUES (@evt4, 'Standard', 1500.00, 1500);
    INSERT INTO tickets (event_id, ticket_type, price, quantity) VALUES (@evt4, 'VIP Front',3500.00, 500);
END;

-- ============================================================
-- SAMPLE BOOKINGS
-- ============================================================
DECLARE @user3 INT = (SELECT user_id FROM users WHERE email='user@eventhub.com');
DECLARE @user5 INT = (SELECT user_id FROM users WHERE email='fatima@eventhub.com');
DECLARE @tid1 INT  = (SELECT TOP 1 ticket_id FROM tickets WHERE event_id=(SELECT event_id FROM events WHERE slug='techfest-lahore-2025') AND ticket_type='General');
DECLARE @eid1 INT  = (SELECT event_id FROM events WHERE slug='techfest-lahore-2025');
DECLARE @tid3 INT  = (SELECT TOP 1 ticket_id FROM tickets WHERE event_id=(SELECT event_id FROM events WHERE slug='digital-marketing-mastery-webinar') AND ticket_type='Standard');
DECLARE @eid3 INT  = (SELECT event_id FROM events WHERE slug='digital-marketing-mastery-webinar');

IF @tid1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM bookings WHERE user_id=@user3 AND event_id=@eid1)
BEGIN
    INSERT INTO bookings (user_id, event_id, ticket_id, booking_ref, quantity, unit_price, total_amount, status, payment_status)
    VALUES (@user3, @eid1, @tid1, 'EH-TECH2025-001', 2, 2500.00, 5000.00, 'confirmed', 'completed');
    UPDATE events SET available_seats=available_seats-2 WHERE event_id=@eid1;
    UPDATE tickets SET sold=sold+2 WHERE ticket_id=@tid1;
END;

IF @tid3 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM bookings WHERE user_id=@user5 AND event_id=@eid3)
BEGIN
    INSERT INTO bookings (user_id, event_id, ticket_id, booking_ref, quantity, unit_price, total_amount, status, payment_status)
    VALUES (@user5, @eid3, @tid3, 'EH-WEB2025-001', 1, 500.00, 500.00, 'confirmed', 'completed');
    UPDATE events SET available_seats=available_seats-1 WHERE event_id=@eid3;
    UPDATE tickets SET sold=sold+1 WHERE ticket_id=@tid3;
END;

-- Sample notifications
INSERT INTO notifications (user_id, title, message, type, related_type)
SELECT user_id, 'Welcome to EventHub!',
       'Thank you for joining EventHub. Discover and book amazing events near you.', 'system', 'system'
FROM users;
GO

PRINT 'Seed data inserted successfully.';
PRINT '';
PRINT '===============================================';
PRINT 'TEST CREDENTIALS:';
PRINT '  Admin:     admin@eventhub.com     / Admin@123';
PRINT '  Organizer: organizer@eventhub.com / Organizer@123';
PRINT '  User:      user@eventhub.com      / User@123';
PRINT '===============================================';
GO
