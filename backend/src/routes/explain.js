import mongoose from "mongoose";
import { Router } from "express";

import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { explainLimiter } from "../middleware/rateLimit.js";
import Scan from "../models/Scan.js";
import { explainScan } from "../services/explainer.js";

const router = Router();
router.use(requireAuth);

router.post("/", explainLimiter, async (req, res, next) => {
  try {
    const scanId = req.body?.scanId;
    if (typeof scanId !== "string" || !mongoose.isValidObjectId(scanId)) {
      throw new HttpError(422, "VALIDATION_ERROR", "Explain request is not valid.", {
        scanId: "scanId is required.",
      });
    }

    const scan = await Scan.findOne({ _id: scanId, userId: req.userId });
    if (!scan) throw new HttpError(404, "NOT_FOUND", "Scan not found.");

    if (scan.explanation) {
      return res.json({
        scanId: scan.id,
        explanation: scan.explanation,
        cached: true,
        generatedBy: scan.explanationSource || "gemini",
      });
    }

    const { text, generatedBy } = await explainScan(scan);
    // Only save real LLM answers, so a later request can try Gemini again after a template fallback.
    if (generatedBy === "gemini") {
      await Scan.updateOne({ _id: scan._id }, { explanation: text, explanationSource: "gemini" });
    }
    return res.json({ scanId: scan.id, explanation: text, cached: false, generatedBy });
  } catch (err) {
    return next(err);
  }
});

export default router;
