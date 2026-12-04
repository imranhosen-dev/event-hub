
import type { Request, Response } from "express";
import { bookingService } from "./booking.service";

const handleError = (res: Response, error: unknown) => {
    const status =
        typeof error === "object" && error !== null && "statusCode" in error
            ? Number(error.statusCode)
            : 500;

    res.status(status).json({
        success: false,
        message: error instanceof Error
            ? error.message
            : "Internal server error"
    });
};

const getId = (value: string) => {
    const id = Number(value);

    if (!Number.isInteger(id) || id <= 0) {
        throw Object.assign(new Error("Invalid booking ID"), {
            statusCode: 400
        });
    }

    return id;
};


// CREATE BOOKING
const createBooking = async (req: Request, res: Response) => {
    try {
        const result = await bookingService.createBookingDB(
            req.body,
            req.user!.id
        );

        res.status(201).json({
            success: true,
            message: "Tickets booked successfully",
            data: result
        });
    } catch (error) {
        handleError(res, error);
    }
};


// GET USER BOOKINGS
const getUserBookings = async (req: Request, res: Response) => {
    try {
        const result = await bookingService.getUserBookingsDB(
            req.user!.id
        );

        res.status(200).json({
            success: true,
            message: "Bookings retrieved successfully",
            data: result
        });
    } catch (error) {
        handleError(res, error);
    }
};


// CANCEL BOOKING
const cancelBooking = async (req: Request, res: Response) => {
    try {
        const id = getId(req.params.id as string);

        const result = await bookingService.cancelBookingDB(
            id,
            req.user!.id
        );

        res.status(200).json({
            success: true,
            message: "Booking cancelled successfully",
            data: result
        });
    } catch (error) {
        handleError(res, error);
    }
};


export const bookingController = {
    createBooking,
    getUserBookings,
    cancelBooking
};
