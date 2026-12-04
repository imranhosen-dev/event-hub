
import { Router } from "express";
import { eventController } from "./event.controller";
import {
    authMiddleware,
    organizerMiddleware
} from "../../middleware/auth.middleware";

const router = Router();

// Public routes
router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getSingleEvent);

// Organizer routes
router.post(
    "/",
    authMiddleware,
    organizerMiddleware,
    eventController.createEvent
);

router.patch(
    "/:id",
    authMiddleware,
    organizerMiddleware,
    eventController.updateEvent
);

router.delete(
    "/:id",
    authMiddleware,
    organizerMiddleware,
    eventController.deleteEvent
);

export const eventRoute = router;
