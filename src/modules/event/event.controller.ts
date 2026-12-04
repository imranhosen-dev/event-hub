
import type { Request, Response } from "express";
import { eventService } from "./event.service";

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
        throw Object.assign(new Error("Invalid event ID"), {
            statusCode: 400
        });
    }

    return id;
};


// CREATE EVENT
const createEvent = async (req: Request, res: Response) => {
    try {
        const result = await eventService.createEventDB(
            req.body,
            req.user!.id
        );

        res.status(201).json({
            success: true,
            message: "Event created successfully",
            data: result
        });
    } catch (error) {
        handleError(res, error);
    }
};


// GET ALL EVENTS
const getAllEvents = async (req: Request, res: Response) => {
    try {
        const search = typeof req.query.search === "string"
            ? req.query.search
            : undefined;

        const result = await eventService.getAllEventsDB(search);

        res.status(200).json({
            success: true,
            message: "Events retrieved successfully",
            data: result
        });
    } catch (error) {
        handleError(res, error);
    }
};


// GET SINGLE EVENT
const getSingleEvent = async (req: Request, res: Response) => {
    try {
        const id = getId(req.params.id as string);

        const result = await eventService.getSingleEventDB(id);

        res.status(200).json({
            success: true,
            message: "Event retrieved successfully",
            data: result
        });
    } catch (error) {
        handleError(res, error);
    }
};


// UPDATE EVENT
const updateEvent = async (req: Request, res: Response) => {
    try {
        const id = getId(req.params.id as string);

        const result = await eventService.updateEventDB(
            id,
            req.user!.id,
            req.body
        );

        res.status(200).json({
            success: true,
            message: "Event updated successfully",
            data: result
        });
    } catch (error) {
        handleError(res, error);
    }
};


// DELETE EVENT
const deleteEvent = async (req: Request, res: Response) => {
    try {
        const id = getId(req.params.id as string);

        await eventService.deleteEventDB(
            id,
            req.user!.id
        );

        res.status(200).json({
            success: true,
            message: "Event deleted successfully",
            data: null
        });
    } catch (error) {
        handleError(res, error);
    }
};


export const eventController = {
    createEvent,
    getAllEvents,
    getSingleEvent,
    updateEvent,
    deleteEvent
};
