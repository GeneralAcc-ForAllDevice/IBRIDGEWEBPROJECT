import mongoose from "mongoose";

const economyConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "default",
      trim: true,
    },
    taxPercent: {
      type: Number,
      required: true,
      default: 5,
      min: 0,
      max: 100,
    },
    adminUserId: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

const economyConfigModel =
  mongoose.models.economyConfig ||
  mongoose.model("economyConfig", economyConfigSchema);

export default economyConfigModel;