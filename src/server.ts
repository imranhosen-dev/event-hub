import app from "./app";
import { initDB } from "./config/db";
import config from "./config/env";

const main = async () => {
    try {
        await initDB();
        app.listen(config.port, () => {
            console.log(`server is running ${config.port}`);
        });
    } catch (error) {
        console.log("Failed to start server:", error);
        process.exit(1);
    }
};
main();
