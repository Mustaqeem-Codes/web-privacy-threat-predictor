import mongoose from "mongoose";
import { Router } from "express";

import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { guestScanLimiter, scanLimiter } from "../middleware/rateLimit.js";
import Scan from "../models/Scan.js";
import { explainScan } from "../services/explainer.js";
import { predict } from "../services/mlClient.js";

const router = Router();

const HOST_RE = /^(?=.{1,253}$)([a-z0-9-]{1,63}\.)+[a-z0-9-]{2,63}$/;

function checkScanBody(body) {
  const details = {};
  const hostname = typeof body?.hostname === "string" ? body.hostname.trim().toLowerCase() : "";
  if (!HOST_RE.test(hostname)) {
    details.hostname = "Send only the hostname, like example.com (no https://, path or port).";
  }
  const features = body?.features;
  if (features === null || typeof features !== "object" || Array.isArray(features)) {
    details.features = "features must be an object of numbers.";
  } else if (Object.keys(features).length > 200) {
    details.features = "Too many features.";
  }
  if (Object.keys(details).length > 0) {
    throw new HttpError(422, "VALIDATION_ERROR", "Scan request is not valid.", details);
  }
  const extensionVersion =
    typeof body?.extensionVersion === "string" ? body.extensionVersion.slice(0, 32) : "";
  return { hostname, features, extensionVersion };
}

function scanToJson(s, explanation = s.explanation) {
  return {
    scanId: s.id,
    hostname: s.hostname,
    scannedAt: s.createdAt.toISOString(),
    verdict: s.verdict,
    probabilities: {
      safe: s.probabilities.safe,
      suspicious: s.probabilities.suspicious,
      threat: s.probabilities.threat,
    },
    confidence: s.confidence,
    uncertain: s.uncertain,
    reasons: s.reasons.map((r) => ({
      feature: r.feature,
      value: r.value,
      impact: r.impact,
      direction: r.direction,
    })),
    modelVersion: s.modelVersion,
    explanation,
    saved: true,
  };
}

router.post("/guest", guestScanLimiter, async (req, res, next) => {
  try {
    const { hostname, features } = checkScanBody(req.body);
    const result = await predict(features);
    const explanation = await explainScan(result);

    res.status(200).json({
      hostname,
      scannedAt: new Date().toISOString(),
      verdict: result.verdict,
      probabilities: result.probabilities,
      confidence: result.confidence,
      uncertain: result.uncertain,
      reasons: result.reasons,
      modelVersion: result.modelVersion,
      explanation: explanation.text,
      saved: false,
    });
  } catch (err) {
    next(err);
  }
});

router.use(requireAuth);

router.post("/", scanLimiter, async (req, res, next) => {
  try {
    const { hostname, features, extensionVersion } = checkScanBody(req.body);
    const result = await predict(features);
    const explanation = await explainScan(result);

    const scan = await Scan.create({
      userId: req.userId,
      hostname,
      extensionVersion,
      verdict: result.verdict,
      probabilities: result.probabilities,
      confidence: result.confidence,
      uncertain: result.uncertain,
      reasons: result.reasons,
      modelVersion: result.modelVersion,
      ...(explanation.generatedBy === "gemini"
        ? { explanation: explanation.text, explanationSource: "gemini" }
        : {}),
    });

    res.status(200).json(scanToJson(scan, explanation.text));
  } catch (err) {
    next(err);
  }
});

router.get("/:scanId", async (req, res, next) => {
  try {
    const { scanId } = req.params;
    const scan = mongoose.isValidObjectId(scanId)
      ? await Scan.findOne({ _id: scanId, userId: req.userId })
      : null;
    if (!scan) throw new HttpError(404, "NOT_FOUND", "Scan not found.");
    res.json(scanToJson(scan));
  } catch (err) {
    next(err);
  }
});

export default router;
