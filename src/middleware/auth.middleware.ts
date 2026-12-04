import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config/env";

interface JwtPayload {
    id: number;
    role: "attendee" | "organizer";
}

export const authMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const authorization = req.headers.authorization;

        if (!authorization) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const token = authorization
            .replace(/^Bearer\s+/i, "")
            .trim();

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Invalid token",
            });
        }

        const decoded = jwt.verify(
            token,
            config.jwt_token_string,
        ) as JwtPayload;

        if (
            !decoded.id ||
            !["attendee", "organizer"].includes(decoded.role)
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid token",
            });
        }

        req.user = {
            id: Number(decoded.id),
            role: decoded.role,
        };

        next();
    } catch (error) {

        return res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }
};

export const organizerMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    if (req.user?.role !== "organizer") {
        return res.status(403).json({
            success: false,
            message: "Organizer only access this action",
        });
    }

    next();
};