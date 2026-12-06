import mongoose from "mongoose";

const foodSchema = new mongoose.Schema(
  {
    userId: { type: String, default: "admin" },
    sellerName: { type: String, default: "IBRIDGE Store" }, // ရောင်းချသူ အမည်
    name: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },

    // Photo data ကို MongoDB ထဲ တိုက်ရိုက်သိမ်းရန် (uploads folder မလိုတော့ပါ)
    imageData: { type: Buffer },
    imageType: { type: String }, // e.g. "image/jpeg", "image/png", "image/webp"

    // ရှိပြီးသား data ဟောင်းများ သို့မဟုတ် fallback အတွက် optional ထားနိုင်သည်
    image: { type: String, default: "" },

    category: { type: String, required: true },
    comments: { type: Array, default: [] }, // Product အောက်မှ Comment များ
  },
  { timestamps: true }
);

const foodModel = mongoose.models.food || mongoose.model("food", foodSchema);
export default foodModel;