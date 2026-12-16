import mongoose from "mongoose";

const feedbackSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    scanId: { type: mongoose.Schema.Types.ObjectId, ref: "Scan", required: true },
    agree: { type: Boolean, required: true },
    comment: { type: String, default: "", maxlength: 500 },
  },
  { timestamps: true }
);

// One feedback per user per scan. Sending again replaces the earlier answer.
feedbackSchema.index({ userId: 1, scanId: 1 }, { unique: true });

export default mongoose.model("Feedback", feedbackSchema);
