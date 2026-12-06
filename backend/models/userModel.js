import mongoose from "mongoose";

const coinLogSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true },
    type: {
      type: String,
      enum: [
        "admin_grant_all",
        "admin_grant_user",
        "spend",
        "reward",
        "transfer_in",
        "transfer_out",
        "purchase_spend",
        "seller_sale",
        "admin_tax",
        "refund",
      ],
      default: "admin_grant_user",
    },
    note: { type: String, default: "" },
    reason: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true },
    role: { type: String, default: "user", trim: true },
    coins: { type: Number, default: 0, min: 0 },
    deliveryFee: { type: Number, default: 2000, min: 0 },
    coinLogs: { type: [coinLogSchema], default: [] },
    avatar: { type: String, default: "" },
    avatarData: { type: Buffer, default: null },
    avatarType: { type: String, default: "" },
    avatarUpdatedAt: { type: Date, default: null },
    phone: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    bio: { type: String, default: "", trim: true },
    lastActive: { type: Date, default: Date.now },
    cartData: { type: Object, default: {} },
    friends: { type: Array, default: [] },
    friendRequests: { type: Array, default: [] },
  },
  { minimize: false, timestamps: true }
);

const userModel = mongoose.models.user || mongoose.model("user", userSchema);
export default userModel;