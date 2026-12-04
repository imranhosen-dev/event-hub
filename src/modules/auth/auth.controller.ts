import type { Request, Response } from "express"
import { authService } from "./auth.service"


const signupUser = async (req: Request, res: Response) => {
    try {
        const result = await authService.signupUserDB(req.body);
        res.status(201).json({
            success: true,
            message: 'User registered successfully.',
            data:result
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        })
    }
}

const loginUser = async (req: Request, res: Response) => {
    try {
        const result = await authService.loginUserDB(req.body);
        res.status(200).json({
            success: true,
            message: 'Login successfully',
            data:result
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message:'Internal server error'
        })
    }
}

export const authController = {
    signupUser,
    loginUser
}