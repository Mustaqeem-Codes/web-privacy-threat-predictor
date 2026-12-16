import bcrypt from "bcryptjs";
import { Router } from "express";

import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { authLimiter, registerLimiter } from "../middleware/rateLimit.js";
import User from "../models/User.js";
import { signToken } from "../utils/token.js";

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Used when the email does not exist, so the response time looks the same.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

function checkCredentials(body) {
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const details = {};
  if (!EMAIL_RE.test(email) || email.length > 254) {
    details.email = "Enter a valid email address.";
  }
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    details.password = "Password must be 8 to 72 characters.";
  }
  if (Object.keys(details).length > 0) {
    throw new HttpError(422, "VALIDATION_ERROR", "Email or password is not valid.", details);
  }
  return { email, password };
}

function emailTaken() {
  return new HttpError(422, "VALIDATION_ERROR", "Email or password is not valid.", {
    email: "This email is already registered.",
  });
}

router.post("/register", registerLimiter, async (req, res, next) => {
  try {
    const { email, password } = checkCredentials(req.body);
    if (await User.exists({ email })) throw emailTaken();

    const passwordHash = await bcrypt.hash(password, 12);
    let user;
    try {
      user = await User.create({ email, passwordHash });
    } catch (err) {
      if (err.code === 11000) throw emailTaken();
      throw err;
    }

    res.status(201).json({ token: signToken(user), user: { id: user.id, email: user.email } });
  } catch (err) {
    next(err);
  }
});

router.post("/login", authLimiter, async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || !password) {
      throw new HttpError(422, "VALIDATION_ERROR", "Email and password are required.");
    }

    const user = await User.findOne({ email }).select("+passwordHash");
    const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) {
      throw new HttpError(401, "UNAUTHORIZED", "Wrong email or password.");
    }

    res.json({ token: signToken(user), user: { id: user.id, email: user.email } });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) throw new HttpError(401, "UNAUTHORIZED", "Missing or invalid token.");
    res.json({ user: { id: user.id, email: user.email } });
  } catch (err) {
    next(err);
  }
});

export default router;
