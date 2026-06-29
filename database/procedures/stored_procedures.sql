-- ============================================================
--  STORED PROCEDURES — Fixed & Complete
-- ============================================================
USE EventManagementDB;
GO

-- ============================================================
-- RegisterUser
-- ============================================================
IF OBJECT_ID('dbo.RegisterUser','P') IS NOT NULL DROP PROCEDURE dbo.RegisterUser;
GO
CREATE PROCEDURE dbo.RegisterUser
    @full_name     NVARCHAR(150),
    @email         VARCHAR(255),
    @password_hash VARCHAR(255),
    @phone         VARCHAR(20)  = NULL,
    @role_name     VARCHAR(50)  = 'Attendee'
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM users WHERE email = @email)
        THROW 50001, 'Email already registered.', 1;

    DECLARE @role_id INT;
    SELECT @role_id = role_id FROM roles WHERE role_name = @role_name;
    IF @role_id IS NULL
        THROW 50002, 'Invalid role.', 1;

    INSERT INTO users (role_id, full_name, email, password_hash, phone)
    VALUES (@role_id, @full_name, @email, @password_hash, @phone);

    SELECT SCOPE_IDENTITY() AS user_id;
END;
GO

-- ============================================================
-- LoginUser
-- ============================================================
IF OBJECT_ID('dbo.LoginUser','P') IS NOT NULL DROP PROCEDURE dbo.LoginUser;
GO
CREATE PROCEDURE dbo.LoginUser
    @email VARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.user_id, u.full_name, u.email, u.password_hash,
           u.is_active, u.avatar_url, r.role_name
    FROM users u
    INNER JOIN roles r ON r.role_id = u.role_id
    WHERE u.email = @email;
END;
GO

-- ============================================================
-- CreateEvent
-- ============================================================
IF OBJECT_ID('dbo.CreateEvent','P') IS NOT NULL DROP PROCEDURE dbo.CreateEvent;
GO
CREATE PROCEDURE dbo.CreateEvent
    @organizer_id   INT,
    @category_id    INT,
    @venue_id       INT,
    @title          NVARCHAR(300),
    @description    NVARCHAR(MAX) = NULL,
    @banner_url     VARCHAR(500)  = NULL,
    @start_datetime DATETIME2,
    @end_datetime   DATETIME2,
    @ticket_price   DECIMAL(10,2) = 0.00,
    @total_seats    INT,
    @status         VARCHAR(20)   = 'draft',
    @ticket_type    VARCHAR(100)  = 'General'
AS
BEGIN
    SET NOCOUNT ON;

    -- Validate: event must not be in the past
    IF @start_datetime < GETDATE()
        THROW 50010, 'Event start date cannot be in the past.', 1;

    -- Validate: end > start
    IF @end_datetime <= @start_datetime
        THROW 50011, 'End time must be after start time.', 1;

    -- Generate slug
    DECLARE @slug VARCHAR(350);
    SET @slug = LOWER(REPLACE(REPLACE(REPLACE(@title,' ','-'),'.',''),'/','-'))
                + '-' + CAST(ABS(CHECKSUM(NEWID())) % 100000 AS VARCHAR);

    -- Insert event
    DECLARE @event_id INT;
    INSERT INTO events (organizer_id, category_id, venue_id, title, slug,
                        description, banner_url, start_datetime, end_datetime,
                        ticket_price, total_seats, available_seats, status)
    VALUES (@organizer_id, @category_id, @venue_id, @title, @slug,
            @description, @banner_url, @start_datetime, @end_datetime,
            @ticket_price, @total_seats, @total_seats, @status);
    SET @event_id = SCOPE_IDENTITY();

    -- Insert default ticket type
    INSERT INTO tickets (event_id, ticket_type, price, quantity)
    VALUES (@event_id, @ticket_type, @ticket_price, @total_seats);

    SELECT @event_id AS event_id, @slug AS slug;
END;
GO

-- ============================================================
-- BookTicket
-- ============================================================
IF OBJECT_ID('dbo.BookTicket','P') IS NOT NULL DROP PROCEDURE dbo.BookTicket;
GO
CREATE PROCEDURE dbo.BookTicket
    @user_id   INT,
    @event_id  INT,
    @ticket_id INT,
    @quantity  INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
        -- Check event status
        DECLARE @status VARCHAR(20), @available INT;
        SELECT @status = status, @available = available_seats
        FROM events WITH (UPDLOCK, ROWLOCK)
        WHERE event_id = @event_id;

        IF @status NOT IN ('published','upcoming','ongoing')
            THROW 50020, 'Event is not open for bookings.', 1;

        IF @available < @quantity
            THROW 50021, 'Not enough seats available.', 1;

        -- Prevent duplicate booking
        IF EXISTS (SELECT 1 FROM bookings
                   WHERE user_id=@user_id AND event_id=@event_id AND status='confirmed')
            THROW 50022, 'You already have an active booking for this event.', 1;

        -- Get ticket price
        DECLARE @price DECIMAL(10,2);
        SELECT @price = price FROM tickets WHERE ticket_id = @ticket_id AND event_id = @event_id;
        IF @price IS NULL THROW 50023, 'Invalid ticket.', 1;

        -- Generate booking ref
        DECLARE @ref VARCHAR(20);
        SET @ref = 'EH' + UPPER(LEFT(REPLACE(CAST(NEWID() AS VARCHAR(36)),'-',''),10));

        -- Insert booking
        DECLARE @booking_id INT;
        INSERT INTO bookings (user_id, event_id, ticket_id, booking_ref, quantity,
                              unit_price, total_amount, status, payment_status)
        VALUES (@user_id, @event_id, @ticket_id, @ref, @quantity,
                @price, @price * @quantity, 'confirmed',
                CASE WHEN @price = 0 THEN 'completed' ELSE 'pending' END);
        SET @booking_id = SCOPE_IDENTITY();

        -- Decrement seats
        UPDATE events   SET available_seats = available_seats - @quantity WHERE event_id = @event_id;
        UPDATE tickets  SET sold = sold + @quantity WHERE ticket_id = @ticket_id;

        -- Notification
        DECLARE @event_title NVARCHAR(300);
        SELECT @event_title = title FROM events WHERE event_id = @event_id;
        INSERT INTO notifications (user_id, title, message, type, related_id, related_type)
        VALUES (@user_id,
                'Booking Confirmed',
                'Your booking for "' + @event_title + '" has been confirmed. Ref: ' + @ref,
                'booking_confirmation', @booking_id, 'booking');

        COMMIT;
        SELECT @booking_id AS booking_id, @ref AS booking_ref,
               @price * @quantity AS total_amount, 'confirmed' AS status;
    END TRY
    BEGIN CATCH
        ROLLBACK;
        THROW;
    END CATCH;
END;
GO

-- ============================================================
-- CancelBooking
-- ============================================================
IF OBJECT_ID('dbo.CancelBooking','P') IS NOT NULL DROP PROCEDURE dbo.CancelBooking;
GO
CREATE PROCEDURE dbo.CancelBooking
    @booking_id INT,
    @user_id    INT,
    @reason     NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @event_id INT, @quantity INT, @ticket_id INT, @current_status VARCHAR(20);
        SELECT @event_id=event_id, @quantity=quantity, @ticket_id=ticket_id, @current_status=status
        FROM bookings WITH (UPDLOCK)
        WHERE booking_id=@booking_id AND user_id=@user_id;

        IF @event_id IS NULL THROW 50030, 'Booking not found.', 1;
        IF @current_status <> 'confirmed' THROW 50031, 'Only confirmed bookings can be cancelled.', 1;

        UPDATE bookings
        SET status='cancelled', cancelled_at=GETDATE(), cancellation_reason=@reason
        WHERE booking_id=@booking_id;

        -- Restore seats
        UPDATE events  SET available_seats = available_seats + @quantity WHERE event_id = @event_id;
        UPDATE tickets SET sold = sold - @quantity WHERE ticket_id = @ticket_id;

        -- Notification
        DECLARE @event_title NVARCHAR(300);
        SELECT @event_title = title FROM events WHERE event_id = @event_id;
        INSERT INTO notifications (user_id, title, message, type, related_id, related_type)
        VALUES (@user_id,
                'Booking Cancelled',
                'Your booking for "' + @event_title + '" has been cancelled.',
                'cancellation', @booking_id, 'booking');

        COMMIT;
        SELECT 'Booking cancelled successfully.' AS message;
    END TRY
    BEGIN CATCH
        ROLLBACK;
        THROW;
    END CATCH;
END;
GO

-- ============================================================
-- GenerateRevenueReport
-- ============================================================
IF OBJECT_ID('dbo.GenerateRevenueReport','P') IS NOT NULL DROP PROCEDURE dbo.GenerateRevenueReport;
GO
CREATE PROCEDURE dbo.GenerateRevenueReport
    @organizer_id INT  = NULL,
    @start_date   DATE = NULL,
    @end_date     DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT
        e.event_id,
        e.title                                               AS event_title,
        ec.name                                               AS category,
        u.full_name                                           AS organizer,
        COUNT(DISTINCT b.booking_id)                          AS total_bookings,
        ISNULL(SUM(b.quantity), 0)                            AS tickets_sold,
        e.total_seats                                         AS total_capacity,
        CASE WHEN e.total_seats > 0
             THEN CAST(ISNULL(SUM(b.quantity),0) * 100.0 / e.total_seats AS DECIMAL(5,1))
             ELSE 0 END                                       AS occupancy_rate_pct,
        ISNULL(SUM(CASE WHEN b.status='confirmed' THEN b.total_amount ELSE 0 END), 0) AS gross_revenue,
        ISNULL(SUM(CASE WHEN b.status='refunded'  THEN b.total_amount ELSE 0 END), 0) AS refunded_amount,
        ISNULL(SUM(CASE WHEN b.status='confirmed' THEN b.total_amount ELSE 0 END), 0)
          - ISNULL(SUM(CASE WHEN b.status='refunded' THEN b.total_amount ELSE 0 END), 0) AS net_revenue,
        ISNULL(AVG(CAST(r.rating AS FLOAT)), 0)              AS avg_rating
    FROM events e
    INNER JOIN event_categories ec ON ec.category_id = e.category_id
    INNER JOIN users u              ON u.user_id      = e.organizer_id
    LEFT  JOIN bookings b           ON b.event_id     = e.event_id
    LEFT  JOIN reviews  r           ON r.event_id     = e.event_id AND r.is_approved = 1
    WHERE (@organizer_id IS NULL OR e.organizer_id = @organizer_id)
      AND (@start_date   IS NULL OR CAST(b.booked_at AS DATE) >= @start_date)
      AND (@end_date     IS NULL OR CAST(b.booked_at AS DATE) <= @end_date)
    GROUP BY e.event_id, e.title, ec.name, u.full_name, e.total_seats
    ORDER BY net_revenue DESC;
END;
GO

-- ============================================================
-- CancelEvent (new)
-- ============================================================
IF OBJECT_ID('dbo.CancelEvent','P') IS NOT NULL DROP PROCEDURE dbo.CancelEvent;
GO
CREATE PROCEDURE dbo.CancelEvent
    @event_id    INT,
    @user_id     INT,
    @is_admin    BIT = 0,
    @reason      NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
        -- Ownership check
        IF @is_admin = 0 AND NOT EXISTS (
            SELECT 1 FROM events WHERE event_id=@event_id AND organizer_id=@user_id
        )
            THROW 50040, 'Not authorized to cancel this event.', 1;

        DECLARE @current_status VARCHAR(20);
        SELECT @current_status = status FROM events WHERE event_id = @event_id;
        IF @current_status = 'cancelled' THROW 50041, 'Event is already cancelled.', 1;
        IF @current_status = 'completed' THROW 50042, 'Cannot cancel a completed event.', 1;

        -- Cancel all confirmed bookings & notify users
        UPDATE bookings SET status='cancelled', cancelled_at=GETDATE(),
               cancellation_reason='Event cancelled by organizer.'
        WHERE event_id=@event_id AND status='confirmed';

        DECLARE @event_title NVARCHAR(300);
        SELECT @event_title = title FROM events WHERE event_id = @event_id;

        INSERT INTO notifications (user_id, title, message, type, related_id, related_type)
        SELECT DISTINCT b.user_id,
               'Event Cancelled',
               'The event "' + @event_title + '" has been cancelled. A refund will be processed.',
               'cancellation', @event_id, 'event'
        FROM bookings b
        WHERE b.event_id = @event_id;

        -- Cancel event
        UPDATE events SET status='cancelled', updated_at=GETDATE() WHERE event_id=@event_id;

        COMMIT;
        SELECT 'Event cancelled and all attendees notified.' AS message;
    END TRY
    BEGIN CATCH
        ROLLBACK;
        THROW;
    END CATCH;
END;
GO

PRINT 'Stored procedures created.';
GO
