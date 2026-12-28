import "./config/env.js";
import app from "./app.js";
import { db } from "./config/database.js";

const PORT = Number(process.env.PORT) || 5001;

async function startServer() {
  try {
    await db.query("SELECT 1");

    console.log("PostgreSQL connected successfully");

    app.listen(PORT, () => {
      console.log(`CollabSpace server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

startServer();
