import mongoose from "mongoose";
import { Router } from "express";

import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import Feedback from "../models/Feedback.js";
import Scan from "../models/Scan.js";

const router = Router();
router.use(requireAuth);

router.post("/", async (req, res, next) => {
  try {
    const { scanId, agree } = req.body ?? {};
    const details = {};

    if (typeof scanId !== "string" || !mongoose.isValidObjectId(scanId)) {
      details.scanId = "scanId is required.";
    }
    if (typeof agree !== "boolean") {
      details.agree = "agree must be true or false.";
    }

    let comment = "";
    if (req.body?.comment !== undefined) {
      if (typeof req.body.comment !== "string" || req.body.comment.trim().length > 500) {
        details.comment = "comment must be text, 500 characters or fewer.";
      } else {
        comment = req.body.comment.trim();
      }
    }

    if (Object.keys(details).length > 0) {
      throw new HttpError(422, "VALIDATION_ERROR", "Feedback is not valid.", details);
    }

    const ownScan = await Scan.exists({ _id: scanId, userId: req.userId });
    if (!ownScan) throw new HttpError(404, "NOT_FOUND", "Scan not found.");

    await Feedback.findOneAndUpdate(
      { userId: req.userId, scanId },
      { agree, comment },
      { upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
