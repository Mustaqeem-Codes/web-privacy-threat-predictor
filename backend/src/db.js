import mongoose from "mongoose";

export function dbState() {
  return mongoose.connection.readyState === 1 ? "connected" : "disconnected";
}
