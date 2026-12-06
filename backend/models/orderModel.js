import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    sellerId: { type: String, default: "", index: true },
    items: { type: Array, required: true },
    amount: { type: Number, required: true },
    subtotalAmount: { type: Number, default: 0 },
    deliveryFee: { type: Number, default: 0 },
    taxPercent: { type: Number, default: 0 },
    taxCoins: { type: Number, default: 0 },
    sellerNetCoins: { type: Number, default: 0 },
    coinsPaid: { type: Number, default: 0 },
    address: { type: Object, required: true },
    status: { type: String, default: "Order Processing", index: true },
    paymentMethod: { type: String, default: "coins_to_seller" },
    payment: { type: Boolean, default: false },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ sellerId: 1, createdAt: -1 });

const orderModel =
  mongoose.models.order || mongoose.model("order", orderSchema);

export default orderModel;