// controllers/economyConfigController.js
import economyConfigModel from "../models/economyConfigModel.js";
import userModel from "../models/userModel.js";

export async function getOrCreateEconomyConfig() {
  let config = await economyConfigModel.findOne({ key: "default" }).lean();
  if (!config) {
    const adminUser = await userModel
      .findOne({ role: "admin" })
      .select("_id")
      .lean();
    const created = await economyConfigModel.create({
      key: "default",
      taxPercent: 5,
      adminUserId: adminUser?._id ? String(adminUser._id) : "",
    });
    config = created.toObject();
  }
  return config;
}

// GET /api/economy/config
export const getEconomyConfig = async (req, res) => {
  try {
    const config = await getOrCreateEconomyConfig();
    return res.json({
      success: true,
      data: {
        taxPercent: Number(config.taxPercent ?? 0),
        adminUserId: config.adminUserId || "",
      },
    });
  } catch (error) {
    console.error("getEconomyConfig error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load economy config" });
  }
};

// POST /api/economy/config/tax
export const updateTaxRate = async (req, res) => {
  try {
    const requesterId = req.userId || req.body?.userId;
    if (!requesterId) {
      return res
        .status(401)
        .json({ success: false, message: "Not Authorized Login Again" });
    }

    const requester = await userModel
      .findById(requesterId)
      .select("role")
      .lean();
    if (!requester || requester.role !== "admin") {
      return res
        .status(403)
        .json({ success: false, message: "Admin access required" });
    }

    const nextTax = Number(req.body?.taxPercent);
    if (!Number.isFinite(nextTax) || nextTax < 0 || nextTax > 100) {
      return res.status(400).json({
        success: false,
        message: "Tax percent must be between 0 and 100",
      });
    }

    const updated = await economyConfigModel.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          taxPercent: nextTax,
          adminUserId: String(requesterId),
        },
      },
      { upsert: true, new: true }
    );

    return res.json({
      success: true,
      message: `Seller tax rate updated to ${updated.taxPercent}%`,
      data: {
        taxPercent: updated.taxPercent,
        adminUserId: updated.adminUserId,
      },
    });
  } catch (error) {
    console.error("updateTaxRate error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update tax rate" });
  }
};