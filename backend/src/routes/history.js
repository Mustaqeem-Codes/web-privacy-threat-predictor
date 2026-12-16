import { Router } from "express";

import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import Scan from "../models/Scan.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const details = {};

    let limit = 20;
    if (req.query.limit !== undefined) {
      limit = Number(req.query.limit);
      if (!Number.isInteger(limit) || limit < 1) {
        details.limit = "limit must be a whole number, 1 or more.";
      }
      limit = Math.min(limit, 100);
    }

    let before = null;
    if (req.query.before !== undefined) {
      before = new Date(String(req.query.before));
      if (Number.isNaN(before.getTime())) {
        details.before = "before must be an ISO date-time like 2026-12-16T09:00:00Z.";
      }
    }

    if (Object.keys(details).length > 0) {
      throw new HttpError(422, "VALIDATION_ERROR", "History query is not valid.", details);
    }

    const filter = { userId: req.userId };
    if (before) filter.createdAt = { $lt: before };

    // Ask for one extra row to know if there is another page.
    const rows = await Scan.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .select("hostname verdict confidence uncertain createdAt")
      .lean();

    const items = rows.slice(0, limit).map((s) => ({
      scanId: s._id.toString(),
      hostname: s.hostname,
      scannedAt: s.createdAt.toISOString(),
      verdict: s.verdict,
      confidence: s.confidence,
      uncertain: s.uncertain,
    }));

    const nextBefore = rows.length > limit ? items[items.length - 1].scannedAt : null;
    res.json({ items, nextBefore });
  } catch (err) {
    next(err);
  }
});

export default router;
