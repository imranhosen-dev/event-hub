
import { pool } from "../../config/db";


// BOOK EVENT
const createBookingDB = async (
    payload: { event_id: number; tickets_booked: number },
    attendeeId: number
) => {
    const { event_id, tickets_booked } = payload;

    if (
        !Number.isInteger(event_id) ||
        event_id <= 0 ||
        !Number.isInteger(tickets_booked) ||
        tickets_booked <= 0
    ) {
        throw Object.assign(
            new Error("Invalid event_id or tickets_booked"),
            { statusCode: 400 }
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Lock event row to prevent concurrent overbooking
        const eventResult = await client.query(
            `
            SELECT *
            FROM events
            WHERE id = $1
            FOR UPDATE
            `,
            [event_id]
        );

        if (!eventResult.rows.length) {
            throw Object.assign(new Error("Event not found"), {
                statusCode: 404
            });
        }

        const event = eventResult.rows[0];

        // Organizer cannot book own event
        if (Number(event.organizer_id) === Number(attendeeId)) {
            throw Object.assign(
                new Error("Organizers cannot book their own events"),
                { statusCode: 403 }
            );
        }

        // Check event date
        if (new Date(event.date).getTime() <= Date.now()) {
            throw Object.assign(
                new Error("This event has already passed"),
                { statusCode: 400 }
            );
        }

        // Check available seats
        if (event.available_seats < tickets_booked) {
            throw Object.assign(
                new Error("Insufficient available seats for this event"),
                { statusCode: 400 }
            );
        }

        // Calculate total price
        const totalPrice = (
            Number(event.price) * tickets_booked
        ).toFixed(2);

        // Reduce available seats
        await client.query(
            `
            UPDATE events
            SET available_seats = available_seats - $1,
                updated_at = NOW()
            WHERE id = $2
            `,
            [tickets_booked, event_id]
        );

        // Create booking
        const bookingResult = await client.query(
            `
            INSERT INTO bookings
            (event_id, attendee_id, tickets_booked, total_price)
            VALUES ($1, $2, $3, $4)
            RETURNING *
            `,
            [event_id, attendeeId, tickets_booked, totalPrice]
        );

        await client.query("COMMIT");

        return bookingResult.rows[0];

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};


// GET USER BOOKINGS
const getUserBookingsDB = async (attendeeId: number) => {
    const result = await pool.query(
        `
        SELECT
            b.id,
            json_build_object(
                'id', e.id,
                'title', e.title,
                'date', e.date,
                'location', e.location
            ) AS event,
            b.tickets_booked,
            b.total_price,
            b.status,
            b.created_at
        FROM bookings b
        JOIN events e ON b.event_id = e.id
        WHERE b.attendee_id = $1
        ORDER BY b.created_at DESC
        `,
        [attendeeId]
    );

    return result.rows;
};


// CANCEL BOOKING
const cancelBookingDB = async (
    bookingId: number,
    attendeeId: number
) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // First find event_id without locking the booking row
        const initialResult = await client.query(
            `SELECT event_id FROM bookings WHERE id = $1`,
            [bookingId]
        );

        if (!initialResult.rows.length) {
            throw Object.assign(new Error("Booking not found"), {
                statusCode: 404
            });
        }

        const eventId = initialResult.rows[0].event_id;

        // Lock event first to serialize seat restoration
        const eventResult = await client.query(
            `SELECT * FROM events WHERE id = $1 FOR UPDATE`,
            [eventId]
        );

        if (!eventResult.rows.length) {
            throw Object.assign(new Error("Event not found"), {
                statusCode: 404
            });
        }

        // Now lock booking and re-check its state
        const bookingResult = await client.query(
            `SELECT * FROM bookings WHERE id = $1 FOR UPDATE`,
            [bookingId]
        );

        if (!bookingResult.rows.length) {
            throw Object.assign(new Error("Booking not found"), {
                statusCode: 404
            });
        }

        const booking = bookingResult.rows[0];
        const event = eventResult.rows[0];

        if (Number(booking.attendee_id) !== Number(attendeeId)) {
            throw Object.assign(
                new Error("You do not own this booking"),
                { statusCode: 403 }
            );
        }

        if (booking.status === "cancelled") {
            throw Object.assign(
                new Error("Booking is already cancelled"),
                { statusCode: 409 }
            );
        }

        if (new Date(event.date).getTime() <= Date.now()) {
            throw Object.assign(
                new Error("Cannot cancel booking after event has started"),
                { statusCode: 400 }
            );
        }

        // Update booking status
        const updatedBooking = await client.query(
            `
            UPDATE bookings
            SET status = 'cancelled',
                updated_at = NOW()
            WHERE id = $1
            RETURNING *
            `,
            [bookingId]
        );

        // Restore available seats
        await client.query(
            `
            UPDATE events
            SET available_seats = available_seats + $1,
                updated_at = NOW()
            WHERE id = $2
            `,
            [booking.tickets_booked, eventId]
        );

        await client.query("COMMIT");

        return updatedBooking.rows[0];

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};


export const bookingService = {
    createBookingDB,
    getUserBookingsDB,
    cancelBookingDB
};
