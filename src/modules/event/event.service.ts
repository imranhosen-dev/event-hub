
import { pool } from "../../config/db";

const createEventDB = async (payload: any, organizerId: number) => {
    const {
        title,
        description,
        category,
        date,
        location,
        total_seats,
        price
    } = payload;

    if (
        !title?.trim() ||
        !description?.trim() ||
        !category?.trim() ||
        !date ||
        !location?.trim() ||
        total_seats === undefined ||
        price === undefined
    ) {
        throw Object.assign(new Error("All event fields are required"), {
            statusCode: 400
        });
    }

    if (
        !Number.isInteger(Number(total_seats)) ||
        Number(total_seats) <= 0 ||
        !Number.isFinite(Number(price)) ||
        Number(price) < 0 ||
        !Number.isFinite(Date.parse(date))
    ) {
        throw Object.assign(new Error("Invalid event data"), {
            statusCode: 400
        });
    }

    const result = await pool.query(
        `
        INSERT INTO events
        (title, description, category, date, location,
         total_seats, available_seats, price, organizer_id)
        VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8)
        RETURNING *
        `,
        [
            title.trim(),
            description.trim(),
            category.trim(),
            date,
            location.trim(),
            total_seats,
            price,
            organizerId
        ]
    );

    return result.rows[0];
};


// GET ALL EVENTS
const getAllEventsDB = async (search?: string) => {
    const result = await pool.query(
        `
        SELECT *
        FROM events
        WHERE
            $1::text IS NULL
            OR title ILIKE '%' || $1 || '%'
            OR description ILIKE '%' || $1 || '%'
        ORDER BY created_at DESC
        `,
        [search?.trim() || null]
    );

    return result.rows;
};


// GET SINGLE EVENT
const getSingleEventDB = async (id: number) => {
    const result = await pool.query(
        `
        SELECT
            e.*,
            json_build_object(
                'id', u.id,
                'name', u.name,
                'email', u.email
            ) AS organizer
        FROM events e
        JOIN users u ON e.organizer_id = u.id
        WHERE e.id = $1
        `,
        [id]
    );

    if (!result.rows.length) {
        throw Object.assign(new Error("Event not found"), {
            statusCode: 404
        });
    }

    return result.rows[0];
};


// UPDATE EVENT
const updateEventDB = async (
    id: number,
    organizerId: number,
    payload: any
) => {
    const allowedFields = [
        "title",
        "description",
        "category",
        "date",
        "location",
        "total_seats",
        "price"
    ];

    const fields = Object.keys(payload);

    if (!fields.length) {
        throw Object.assign(new Error("Update data is required"), {
            statusCode: 400
        });
    }

    if (!fields.every(field => allowedFields.includes(field))) {
        throw Object.assign(new Error("Invalid update fields"), {
            statusCode: 400
        });
    }

    if (
        ("total_seats" in payload &&
            (!Number.isInteger(Number(payload.total_seats)) ||
             Number(payload.total_seats) <= 0)) ||
        ("price" in payload &&
            (!Number.isFinite(Number(payload.price)) ||
             Number(payload.price) < 0)) ||
        ("date" in payload &&
            !Number.isFinite(Date.parse(payload.date)))
    ) {
        throw Object.assign(new Error("Invalid update data"), {
            statusCode: 400
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const eventResult = await client.query(
            `SELECT * FROM events WHERE id = $1 FOR UPDATE`,
            [id]
        );

        if (!eventResult.rows.length) {
            throw Object.assign(new Error("Event not found"), {
                statusCode: 404
            });
        }

        const event = eventResult.rows[0];

        if (event.organizer_id !== organizerId) {
            throw Object.assign(new Error("You do not own this event"), {
                statusCode: 403
            });
        }

        const values: any[] = [];
        const setClauses: string[] = [];

        for (const field of fields) {
            const value = payload[field];

            if (
                ["title", "description", "category", "location"].includes(field) &&
                (typeof value !== "string" || !value.trim())
            ) {
                throw Object.assign(new Error(`Invalid ${field}`), {
                    statusCode: 400
                });
            }

            values.push(
                typeof value === "string" ? value.trim() : value
            );

            setClauses.push(`${field} = $${values.length}`);
        }

        if ("total_seats" in payload) {
            const soldResult = await client.query(
                `
                SELECT COALESCE(SUM(tickets_booked), 0) AS sold
                FROM bookings
                WHERE event_id = $1 AND status = 'confirmed'
                `,
                [id]
            );

            const sold = Number(soldResult.rows[0].sold);
            const newTotal = Number(payload.total_seats);

            if (newTotal < sold) {
                throw Object.assign(
                    new Error("Total seats cannot be less than tickets sold"),
                    { statusCode: 400 }
                );
            }

            values.push(newTotal - sold);
            setClauses.push(`available_seats = $${values.length}`);
        }

        values.push(id);

        const result = await client.query(
            `
            UPDATE events
            SET ${setClauses.join(", ")}, updated_at = NOW()
            WHERE id = $${values.length}
            RETURNING *
            `,
            values
        );

        await client.query("COMMIT");

        return result.rows[0];

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};


// DELETE EVENT
const deleteEventDB = async (id: number, organizerId: number) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const eventResult = await client.query(
            `SELECT * FROM events WHERE id = $1 FOR UPDATE`,
            [id]
        );

        if (!eventResult.rows.length) {
            throw Object.assign(new Error("Event not found"), {
                statusCode: 404
            });
        }

        if (eventResult.rows[0].organizer_id !== organizerId) {
            throw Object.assign(new Error("You do not own this event"), {
                statusCode: 403
            });
        }

        const bookingResult = await client.query(
            `
            SELECT id FROM bookings
            WHERE event_id = $1 AND status = 'confirmed'
            LIMIT 1
            `,
            [id]
        );

        if (bookingResult.rows.length) {
            throw Object.assign(
                new Error("Event has confirmed bookings and cannot be deleted"),
                { statusCode: 400 }
            );
        }

        await client.query(
            `DELETE FROM events WHERE id = $1`,
            [id]
        );

        await client.query("COMMIT");

        return null;

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};


export const eventService = {
    createEventDB,
    getAllEventsDB,
    getSingleEventDB,
    updateEventDB,
    deleteEventDB
};
