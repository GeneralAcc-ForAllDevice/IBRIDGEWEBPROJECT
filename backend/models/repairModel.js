import mongoose from "mongoose";

const repairSchema = new mongoose.Schema(
  {
    trackingCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true, // Admin ရိုက်ထည့်သော Code (ဥပမာ - IBR-101)
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },
    deviceModel: {
      type: String,
      required: true,
      trim: true,
    },
    issueDescription: {
      type: String,
      default: "",
      trim: true,
    },
    estimatedCost: {
      type: String,
      default: "စစ်ဆေးဆဲ",
      trim: true,
    },
    status: {
      type: String,
      default: "မပြင်ရသေးပါ", // မပြင်ရသေးပါ | ပြင်ဆင်နေဆဲ | ပြင်ဆင်ပြီးပါပြီ
      index: true,
    },
    technicianName: {
      type: String,
      default: "IBRIDGE Technician",
      trim: true,
    },
    technicianPhone: {
      type: String,
      default: "09-757779228",
      trim: true,
    },
    technicianUserId: {
      type: String,
      default: "",
      trim: true,
    }, // Chat မှ တိုက်ရိုက်စကားပြောရန် Technician ID
    technicianNote: {
      type: String,
      default: "",
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

repairSchema.index({ status: 1, createdAt: -1 });

const repairModel =
  mongoose.models.repair || mongoose.model("repair", repairSchema);

export default repairModel;