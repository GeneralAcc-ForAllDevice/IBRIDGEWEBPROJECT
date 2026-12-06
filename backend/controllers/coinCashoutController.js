// controllers/coinCashoutController.js
import coinCashoutModel from "../models/coinCashoutModel.js";
import userModel from "../models/userModel.js";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const resolveUserId = (req) =>
  req.userId ||
  req.user?._id ||
  req.user?.id ||
  req.body?.userId ||
  req.body?.id ||
  "";

const normalizeMethod = (raw) => {
  const cleaned = String(raw || "kpay")
    .trim()
    .toLowerCase();
  return cleaned === "wave" ? "wave" : "kpay";
};

const channelLabel = (method) =>
  normalizeMethod(method) === "wave" ? "Wave" : "KPay";

// POST /api/coin-cashout/request
export const createCoinCashoutRequest = async (req, res) => {
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res
        .status(401)
        .json({ success: false, message: "Authentication required" });
    }

    const coinsAmount = Math.floor(Number(req.body?.coinsAmount || 0));
    if (!Number.isInteger(coinsAmount) || coinsAmount < 100) {
      return res.status(400).json({
        success: false,
        message: "Minimum cash-out is 100 Coins (MMK 100)",
      });
    }

    const paymentMethod = normalizeMethod(
      req.body?.paymentMethod || req.body?.provider
    );
    const label = channelLabel(paymentMethod);
    const receiverPhone = String(req.body?.receiverPhone || "").trim();
    const receiverName = String(req.body?.receiverName || "").trim();
    const note = String(req.body?.note || "").trim();

    if (!receiverPhone) {
      return res.status(400).json({
        success: false,
        message: `Receiving ${label} phone number is required`,
      });
    }

    const amountMMK = coinsAmount * RATE_MMK_PER_COIN;
    const spendNote = `Cash-Out Request to ${label} (${receiverPhone}): -${coinsAmount.toLocaleString()} Coins (MMK ${amountMMK.toLocaleString()})`;

    // Atomically lock/deduct coins from user balance first
    const updatedUser = await userModel
      .findOneAndUpdate(
        { _id: userId, coins: { $gte: coinsAmount } },
        {
          $inc: { coins: -coinsAmount },
          $push: {
            coinLogs: {
              amount: -coinsAmount,
              type: "spend",
              note: spendNote,
              reason: spendNote,
              createdAt: new Date(),
            },
          },
        },
        { new: true }
      )
      .select("name email coins");

    if (!updatedUser) {
      return res.status(400).json({
        success: false,
        message: `Insufficient Coin balance. Need ${coinsAmount.toLocaleString()} Coins (MMK ${amountMMK.toLocaleString()})`,
      });
    }

    try {
      const cashout = await coinCashoutModel.create({
        userId: updatedUser._id,
        userName: updatedUser.name || "",
        userEmail: updatedUser.email || "",
        paymentMethod,
        coinsAmount,
        amountMMK,
        receiverPhone,
        receiverName,
        note,
        status: "pending",
      });

      return res.status(201).json({
        success: true,
        message: `${label} Cash-Out Request submitted (${coinsAmount.toLocaleString()} Coins = MMK ${amountMMK.toLocaleString()})`,
        data: {
          request: cashout,
          coins: updatedUser.coins,
        },
      });
    } catch (createErr) {
      // Refund deducted coins if creating the request fails
      await userModel.findByIdAndUpdate(userId, {
        $inc: { coins: coinsAmount },
        $push: {
          coinLogs: {
            amount: coinsAmount,
            type: "refund",
            note: `Refunded ${coinsAmount.toLocaleString()} Coins (cash-out request save failed)`,
            reason: `Refunded ${coinsAmount.toLocaleString()} Coins (cash-out request save failed)`,
            createdAt: new Date(),
          },
        },
      });
      throw createErr;
    }
  } catch (error) {
    console.error("createCoinCashoutRequest error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to submit cash-out request" });
  }
};

// GET /api/coin-cashout/my-requests
export const getMyCoinCashoutRequests = async (req, res) => {
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res
        .status(401)
        .json({ success: false, message: "Authentication required" });
    }

    const requests = await coinCashoutModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, data: requests });
  } catch (error) {
    console.error("getMyCoinCashoutRequests error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load cash-out requests" });
  }
};

// GET /api/coin-cashout/admin/list
export const adminListCoinCashoutRequests = async (req, res) => {
  try {
    const requesterId = resolveUserId(req);
    const admin = await userModel.findById(requesterId).select("role");
    if (!admin || admin.role !== "admin") {
      return res
        .status(403)
        .json({ success: false, message: "Admin access required" });
    }

    const requests = await coinCashoutModel
      .find({})
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ success: true, data: requests });
  } catch (error) {
    console.error("adminListCoinCashoutRequests error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load cash-out requests" });
  }
};

// POST /api/coin-cashout/admin/approve
export const adminApproveCoinCashoutRequest = async (req, res) => {
  try {
    const requesterId = resolveUserId(req);
    const admin = await userModel.findById(requesterId).select("role");
    if (!admin || admin.role !== "admin") {
      return res
        .status(403)
        .json({ success: false, message: "Admin access required" });
    }

    const { requestId } = req.body;
    const cashout = await coinCashoutModel.findOneAndUpdate(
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

    if (!cashout) {
      return res.status(404).json({
        success: false,
        message: "Pending cash-out request not found or already processed",
      });
    }

    return res.json({
      success: true,
      message: `Approved ${channelLabel(
        cashout.paymentMethod
      )} cash-out of MMK ${cashout.amountMMK.toLocaleString()} to ${
        cashout.receiverPhone
      }`,
      data: cashout,
    });
  } catch (error) {
    console.error("adminApproveCoinCashoutRequest error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to approve cash-out request" });
  }
};

// POST /api/coin-cashout/admin/reject
export const adminRejectCoinCashoutRequest = async (req, res) => {
  try {
    const requesterId = resolveUserId(req);
    const admin = await userModel.findById(requesterId).select("role");
    if (!admin || admin.role !== "admin") {
      return res
        .status(403)
        .json({ success: false, message: "Admin access required" });
    }

    const { requestId } = req.body;
    const cashout = await coinCashoutModel.findOneAndUpdate(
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

    if (!cashout) {
      return res.status(404).json({
        success: false,
        message: "Pending cash-out request not found or already processed",
      });
    }

    const label = channelLabel(cashout.paymentMethod);
    const refundNote = `Refunded ${cashout.coinsAmount.toLocaleString()} Coins (${label} cash-out rejected)`;

    await userModel.findByIdAndUpdate(cashout.userId, {
      $inc: { coins: cashout.coinsAmount },
      $push: {
        coinLogs: {
          amount: cashout.coinsAmount,
          type: "refund",
          note: refundNote,
          reason: refundNote,
          createdAt: new Date(),
        },
      },
    });

    return res.json({
      success: true,
      message: `Rejected ${label} cash-out and refunded ${cashout.coinsAmount.toLocaleString()} Coins`,
      data: cashout,
    });
  } catch (error) {
    console.error("adminRejectCoinCashoutRequest error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to reject cash-out request" });
  }
};