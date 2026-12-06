import mongoose from "mongoose";

const softwareSchema = new mongoose.Schema(
  {
    userId: { type: String, default: "admin", trim: true, index: true }, // <-- မည်သည့် User တင်ထားကြောင်း မှတ်သားရန်
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, default: 0, min: 0 },
    image: { type: String, default: "" }, // <-- ပုံမပါလည်း ရအောင် ပြင်ထားသည်
    imageData: { type: Buffer },
    imageType: { type: String, default: "" },
    category: { type: String, required: true, trim: true, index: true },
    version: { type: String, required: true, trim: true },
    platform: {
      type: String,
      required: true,
      default: "Windows",
      trim: true,
      index: true,
    },
    downloadUrl: { type: String, default: "", trim: true },
    fileSize: { type: String, default: "N/A", trim: true },
    license: { type: String, default: "Free", trim: true },
  },
  { timestamps: true }
);

softwareSchema.index({ category: 1, createdAt: -1 });

const softwareModel =
  mongoose.models.software || mongoose.model("software", softwareSchema);

export default softwareModel;