import coinTopupModel from "../models/coinTopupModel.js";
import userModel from "../models/userModel.js";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const resolveUserId = (req) =>
  req.userId ||
  req.user?._id ||
  req.user?.id ||
  req.body?.userId ||
  req.body?.id ||
  "";

const normalizePaymentMethod = (rawValue) => {
  const cleaned = String(rawValue || "kpay")
    .trim()
    .toLowerCase();
  return cleaned === "wave" ? "wave" : "kpay";
};

const formatChannelLabel = (method) =>
  normalizePaymentMethod(method) === "wave" ? "Wave" : "KPay";

// POST /api/coin-topup/request
export const createCoinTopupRequest = async (req, res) => {
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res
        .status(401)
        .json({ success: false, message: "Authentication required" });
    }

    const coinsAmount = Math.floor(Number(req.body?.coinsAmount || 0));
    if (!Number.isInteger(coinsAmount) || coinsAmount < 10) {
      return res.status(400).json({
        success: false,
        message: "Minimum top-up is MMK 10 (10 Coins)",
      });
    }

    const paymentMethod = normalizePaymentMethod(
      req.body?.paymentMethod || req.body?.provider
    );
    const channelLabel = formatChannelLabel(paymentMethod);

    const senderPhone = String(req.body?.senderPhone || "").trim();
    const transactionRef = String(req.body?.transactionRef || "").trim();
    const referenceCode = String(req.body?.referenceCode || "").trim();
    const note = String(req.body?.note || "").trim();

    if (!senderPhone || !transactionRef) {
      return res.status(400).json({
        success: false,
        message: `Sender ${channelLabel} phone and transaction reference are required`,
      });
    }

    const user = await userModel.findById(userId).select("name email");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const amountMMK = coinsAmount * RATE_MMK_PER_COIN;
    const screenshot = req.file?.filename ? req.file.filename : "";

    const topup = await coinTopupModel.create({
      userId: user._id,
      userName: user.name || "",
      userEmail: user.email || "",
      paymentMethod,
      coinsAmount,
      amountMMK,
      senderPhone,
      transactionRef,
      referenceCode,
      note,
      screenshot,
      status: "pending",
    });

    return res.status(201).json({
      success: true,
      message: `${channelLabel} Top-Up Request submitted. Coins will be added after Admin approval.`,
      data: topup,
    });
  } catch (error) {
    console.error("createCoinTopupRequest error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to submit top-up request" });
  }
};

// GET /api/coin-topup/my-requests
export const getMyCoinTopupRequests = async (req, res) => {
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res
        .status(401)
        .json({ success: false, message: "Authentication required" });
    }

    const requests = await coinTopupModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, data: requests });
  } catch (error) {
    console.error("getMyCoinTopupRequests error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load top-up requests" });
  }
};

// GET /api/coin-topup/admin/list
export const adminListCoinTopupRequests = async (req, res) => {
  try {
    const requesterId = resolveUserId(req);
    const admin = await userModel.findById(requesterId).select("role");
    if (!admin || admin.role !== "admin") {
      return res
        .status(403)
        .json({ success: false, message: "Admin access required" });
    }

    const requests = await coinTopupModel
      .find({})
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ success: true, data: requests });
  } catch (error) {
    console.error("adminListCoinTopupRequests error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load top-up requests" });
  }
};

// POST /api/coin-topup/admin/approve
export const adminApproveCoinTopupRequest = async (req, res) => {
  try {
    const requesterId = resolveUserId(req);
    const admin = await userModel.findById(requesterId).select("role");
    if (!admin || admin.role !== "admin") {
      return res
        .status(403)
        .json({ success: false, message: "Admin access required" });
    }

    const { requestId } = req.body;
    const topup = await coinTopupModel.findOneAndUpdate(
      { _id: requestId, status: "pending" },
      {
        $set: {
          status: "approved",
          reviewedBy: requesterId,
          reviewedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!topup) {
      return res.status(404).json({
        success: false,
        message: "Pending top-up request not found or already processed",
      });
    }

    const channelLabel = formatChannelLabel(topup.paymentMethod);
    const logMessage = `${channelLabel} Top-Up Approved (MMK ${topup.amountMMK} • Ref: ${topup.transactionRef})`;

    const updatedUser = await userModel.findByIdAndUpdate(
      topup.userId,
      {
        $inc: { coins: topup.coinsAmount },
        $push: {
          coinLogs: {
            amount: topup.coinsAmount,
            type: "admin_grant_user",
            note: logMessage,
            reason: logMessage,
            createdAt: new Date(),
          },
        },
      },
      { new: true, select: "coins" }
    );

    return res.json({
      success: true,
      message: `Approved ${channelLabel} MMK ${topup.amountMMK} (${topup.coinsAmount} Coins) for ${
        topup.userName || "user"
      }`,
      data: { request: topup, userCoins: updatedUser?.coins ?? 0 },
    });
  } catch (error) {
    console.error("adminApproveCoinTopupRequest error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to approve top-up request" });
  }
};

// POST /api/coin-topup/admin/reject
export const adminRejectCoinTopupRequest = async (req, res) => {
  try {
    const requesterId = resolveUserId(req);
    const admin = await userModel.findById(requesterId).select("role");
    if (!admin || admin.role !== "admin") {
      return res
        .status(403)
        .json({ success: false, message: "Admin access required" });
    }

    const { requestId } = req.body;
    const topup = await coinTopupModel.findOneAndUpdate(
      { _id: requestId, status: "pending" },
      {
        $set: {
          status: "rejected",
          reviewedBy: requesterId,
          reviewedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!topup) {
      return res.status(404).json({
        success: false,
        message: "Pending top-up request not found or already processed",
      });
    }

    const channelLabel = formatChannelLabel(topup.paymentMethod);

    return res.json({
      success: true,
      message: `${channelLabel} Top-Up Request rejected`,
      data: topup,
    });
  } catch (error) {
    console.error("adminRejectCoinTopupRequest error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to reject top-up request" });
  }
};