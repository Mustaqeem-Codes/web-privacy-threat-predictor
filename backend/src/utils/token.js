import jwt from "jsonwebtoken";

import { config } from "../config.js";

export function signToken(user) {
  return jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}
