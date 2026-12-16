import jwt from "jsonwebtoken";

import { config } from "../config.js";
import { HttpError } from "./errors.js";

export function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return next(new HttpError(401, "UNAUTHORIZED", "Missing or invalid token."));
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    req.userId = payload.sub;
    return next();
  } catch {
    return next(new HttpError(401, "UNAUTHORIZED", "Missing or invalid token."));
  }
}
