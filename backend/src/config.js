import "dotenv/config";

function parseOriginList(value, fallback = []) {
  const origins = typeof value === "string"
    ? value.split(",").map((origin) => origin.trim()).filter(Boolean)
    : [];
  return origins.length > 0 ? origins : fallback;
}

export const config = {
  port: Number(process.env.PORT) || 5000,
  corsOrigins: parseOriginList(process.env.CORS_ORIGIN, [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]),
  extensionOrigins: parseOriginList(process.env.EXTENSION_ORIGINS),
  mlServiceUrl: process.env.ML_SERVICE_URL || "http://127.0.0.1:8000",
  mongoUri: process.env.MONGODB_URI || "",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "",
};
