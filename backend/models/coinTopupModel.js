import mongoose from "mongoose";

const coinTopupSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
      index: true,
    },
    userName: { type: String, default: "", trim: true },
    userEmail: { type: String, default: "", trim: true },
    paymentMethod: {
      type: String,
      enum: ["kpay", "wave"],
      default: "kpay",
      lowercase: true,
      trim: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ["kpay", "wave"],
      default: "kpay",
      lowercase: true,
      trim: true,
    },
    coinsAmount: { type: Number, required: true, min: 1 },
    amountMMK: { type: Number, required: true, min: 1 },
    senderPhone: { type: String, required: true, trim: true },
    transactionRef: { type: String, required: true, trim: true, index: true },
    referenceCode: { type: String, default: "", trim: true },
    note: { type: String, default: "", trim: true },
    screenshot: { type: String, default: "" },
    screenshotData: { type: Buffer, default: null },
    screenshotType: { type: String, default: "" },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      default: null,
    },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

coinTopupSchema.index({ status: 1, createdAt: -1 });
coinTopupSchema.index({ userId: 1, createdAt: -1 });

const coinTopupModel =
  mongoose.models.coinTopup || mongoose.model("coinTopup", coinTopupSchema);

export default coinTopupModel;