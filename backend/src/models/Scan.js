import mongoose from "mongoose";

const reasonSchema = new mongoose.Schema(
  {
    feature: { type: String, required: true },
    value: { type: Number, required: true },
    impact: { type: Number, required: true },
    direction: { type: String, enum: ["supports_verdict", "opposes_verdict"], required: true },
  },
  { _id: false }
);

const scanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    hostname: { type: String, required: true, maxlength: 253 },
    extensionVersion: { type: String, default: "", maxlength: 32 },
    verdict: { type: String, enum: ["safe", "suspicious", "threat"], required: true },
    probabilities: {
      safe: { type: Number, required: true },
      suspicious: { type: Number, required: true },
      threat: { type: Number, required: true },
    },
    confidence: { type: Number, required: true },
    uncertain: { type: Boolean, required: true },
    reasons: [reasonSchema],
    modelVersion: { type: String, required: true },
    explanation: { type: String, default: null },
    explanationSource: { type: String, default: "" },
  },
  { timestamps: true }
);

scanSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model("Scan", scanSchema);
