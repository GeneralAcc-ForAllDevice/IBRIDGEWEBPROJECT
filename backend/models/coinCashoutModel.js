import mongoose from "mongoose";

const coinCashoutSchema = new mongoose.Schema(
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
      required: true,
      default: "kpay",
      index: true,
    },
    coinsAmount: { type: Number, required: true, min: 1 },
    amountMMK: { type: Number, required: true, min: 1 },
    receiverPhone: { type: String, required: true, trim: true },
    receiverName: { type: String, default: "", trim: true },
    note: { type: String, default: "", trim: true },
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

const coinCashoutModel =
  mongoose.models.coinCashout ||
  mongoose.model("coinCashout", coinCashoutSchema);

export default coinCashoutModel;