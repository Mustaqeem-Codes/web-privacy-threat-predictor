import { rateLimit } from "express-rate-limit";

import { HttpError } from "./errors.js";

function handler(req, res, next) {
  next(new HttpError(429, "RATE_LIMITED", "Too many requests. Please wait and try again."));
}

const base = { standardHeaders: true, legacyHeaders: false, handler };

// Login: only failed attempts count, 10 per 15 minutes per IP.
export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
});

// Register: 20 per hour per IP.
export const registerLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 20,
});

// Scan: 30 per minute per logged-in user (requireAuth runs first, so userId exists).
export const scanLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 30,
  keyGenerator: (req) => req.userId,
});

// Guest scans call both the ML service and the explanation provider.
export const guestScanLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 5,
});

// Explain calls an outside LLM, so it is stricter: 10 per minute per user.
export const explainLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.userId,
});
