import dotenv from "dotenv";
import path from "path";
dotenv.config({
    path: path.join(process.cwd(), ".env"),
});

const config = {
    port: process.env.PORT,
    connection_db_string: process.env.DATABASE_URL_SECRET as string,
    jwt_token_string: process.env.JWT_SECRET_TOKEN as string,
};

export default config;
