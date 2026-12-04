import bcrypt from "bcryptjs";
import { pool } from "../../config/db";
import type { LoginUser, SignupUser } from "../../types/auth.type";
import jwt from "jsonwebtoken";
import config from "../../config/env";

const signupUserDB = async (payload: SignupUser) => {
    const { name, email, password } = payload;

    const userRole = payload.role ?? "attendee";

    // validation
    if (!name?.trim() || !email?.trim() || !password) {
        throw Object.assign(new Error("name,email,password are required"), {
            statusCode: 400,
        });
    }
    // email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
        throw Object.assign(new Error("Invalid email format"), {
            statusCode: 400,
        });
    }
    if (password.length < 8) {
        throw Object.assign(
            new Error("Password must be at least 8 characters"),
            { statusCode: 400 },
        );
    }
    const lowerCaseEmail = email.trim().toLowerCase();
    const exitUser = await pool.query(`SELECT id FROM users WHERE email = $1`, [
        lowerCaseEmail,
    ]);
    if (exitUser.rows.length > 0) {
        throw new Error("Email already registered.");
    }

    // password hash
    const hashPassword = await bcrypt.hash(password, 10);

    try {
        const result = await pool.query(
            `
            INSERT INTO users (name, email, password, role)
                        VALUES ($1, $2, $3, $4)
                        RETURNING id, name, email, role, created_at, updated_at
                        `,
            [name.trim(), lowerCaseEmail, hashPassword, userRole],
        );
        return result.rows[0];
    } catch (error) {
        console.log(error);
    }
};

const loginUserDB = async (payload: LoginUser) => {
    const { email, password } = payload;
    if (!email?.trim() || !password) {
        throw new Error("Email and Password are required");
    }
    const lowerCaseEmail = email.trim().toLowerCase();

    const result = await pool.query(
        `
        SELECT * FROM users WHERE email=$1
        `,
        [lowerCaseEmail],
    );
    const user = result.rows[0];

    if (!user) {
        throw new Error("Invalid email or password");
    }

    const comparePassword = await bcrypt.compare(password, user.password);
    if (!comparePassword) {
        throw new Error("Invalid email or Password");
    }

    const jwtPayload = {
        id: user.id,
        role: user.role,
    };
    // generate token
    const jwtAccessToken = jwt.sign(jwtPayload, config.jwt_token_string, {
        expiresIn: "20d",
    });
    const safeUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
    };
    return { jwtAccessToken, user: safeUser };
};

export const authService = {
    signupUserDB,
    loginUserDB,
};
