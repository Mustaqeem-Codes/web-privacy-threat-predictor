import bcrypt from "bcryptjs";
import { Router } from "express";
import { OAuth2Client } from "google-auth-library";

import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { authLimiter, registerLimiter } from "../middleware/rateLimit.js";
import User from "../models/User.js";
import { signToken } from "../utils/token.js";

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Used when the email does not exist, so the response time looks the same.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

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

function userPayload(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role || "user",
  };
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

    res.status(201).json({ token: signToken(user), user: userPayload(user) });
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
    if (user && !user.passwordHash) {
      throw new HttpError(401, "UNAUTHORIZED", "This account uses Google Sign-In.");
    }

    const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) {
      throw new HttpError(401, "UNAUTHORIZED", "Wrong email or password.");
    }

    res.json({ token: signToken(user), user: userPayload(user) });
  } catch (err) {
    next(err);
  }
});

router.post("/google", authLimiter, async (req, res, next) => {
  try {
    if (!googleClient || !GOOGLE_CLIENT_ID) {
      throw new HttpError(500, "CONFIG_ERROR", "Google Sign-In is not configured on the server.");
    }

    const credential = typeof req.body?.credential === "string" ? req.body.credential.trim() : "";
    if (!credential) {
      throw new HttpError(422, "VALIDATION_ERROR", "Google credential is required.");
    }

    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch {
      throw new HttpError(401, "UNAUTHORIZED", "Invalid or expired Google token.");
    }

    const email = typeof payload?.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!email || !payload?.email_verified) {
      throw new HttpError(401, "UNAUTHORIZED", "Google account email is not verified.");
    }

    let user = await User.findOne({ email });
    if (!user) {
      try {
        user = await User.create({
          email,
          googleId: payload.sub,
          isVerified: true,
        });
      } catch (err) {
        if (err.code === 11000) {
          user = await User.findOne({ email });
        } else {
          throw err;
        }
      }
    } else {
      let dirty = false;
      if (!user.googleId && payload.sub) {
        user.googleId = payload.sub;
        dirty = true;
      }
      if (user.isVerified === false) {
        user.isVerified = true;
        dirty = true;
      }
      if (dirty) await user.save();
    }

    res.json({ token: signToken(user), user: userPayload(user) });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) throw new HttpError(401, "UNAUTHORIZED", "Missing or invalid token.");
    res.json({ user: userPayload(user) });
  } catch (err) {
    next(err);
  }
});

export default router;