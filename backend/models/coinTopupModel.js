import mongoose from "mongoose";

const coinTopupSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
      index: true,
    },
    userName: { type: String, default: "" },
    userEmail: { type: String, default: "" },
    paymentMethod: {
      type: String,
      enum: ["kpay", "wave"],
      default: "kpay",
      index: true,
    },
    coinsAmount: { type: Number, required: true, min: 1 },
    amountMMK: { type: Number, required: true, min: 1 },
    senderPhone: { type: String, required: true, trim: true },
    transactionRef: { type: String, required: true, trim: true },
    referenceCode: { type: String, default: "", trim: true },
    note: { type: String, default: "", trim: true },
    screenshot: { type: String, default: "" },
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

const coinTopupModel =
  mongoose.models.coinTopup || mongoose.model("coinTopup", coinTopupSchema);

export default coinTopupModel;