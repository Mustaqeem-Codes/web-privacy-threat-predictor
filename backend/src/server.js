import mongoose from "mongoose";
import app from "./app.js";
import { config } from "./config.js";

async function startServer() {
  try {
    if (!config.mongoUri) {
      throw new Error("MONGODB_URI is missing in backend/.env");
    }
    if (!config.jwtSecret) {
      throw new Error("JWT_SECRET is missing in backend/.env");
    }

    await mongoose.connect(config.mongoUri);
    console.log(`MongoDB connected (database: ${mongoose.connection.name})`);

    app.listen(config.port, () => {
      console.log(`Backend listening on http://127.0.0.1:${config.port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();
