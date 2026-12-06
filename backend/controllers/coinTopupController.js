import mongoose from "mongoose";
import coinTopupModel from "../models/coinTopupModel.js";
import userModel from "../models/userModel.js";

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

const formatTopupItem = (doc, userMap = new Map()) => {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  const uid = String(plain.userId || "");
  const matchedUser = userMap.get(uid);
  const hasBinary = Boolean(plain.screenshotData && plain.screenshotData.length > 0);
  const hasLegacyPath = Boolean(plain.screenshot && String(plain.screenshot).trim());

  return {
    _id: plain._id,
    userId: plain.userId,
    userName: plain.userName || matchedUser?.name || "User",
    userEmail: plain.userEmail || matchedUser?.email || "",
    paymentMethod: plain.paymentMethod || plain.provider || "kpay",
    provider: plain.provider || plain.paymentMethod || "kpay",
    coinsAmount: Number(plain.coinsAmount || 0),
    amountMMK:
      plain.amountMMK !== undefined && plain.amountMMK !== null
        ? Number(plain.amountMMK)
        : Number(plain.coinsAmount || 0),
    senderPhone: plain.senderPhone || "",
    transactionRef: plain.transactionRef || "",
    referenceCode: plain.referenceCode || "",
    note: plain.note || "",
    status: plain.status || "pending",
    hasScreenshot: hasBinary || hasLegacyPath,
    screenshotType: plain.screenshotType || "",
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
};

// POST /api/coin-topup/request
const createCoinTopupRequest = async (req, res) => {
  try {
    const userId = req.userId || req.body?.userId;
    if (!userId || !isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const rawCoins = Number(req.body?.coinsAmount ?? req.body?.coins ?? 0);
    const coinsAmount = Math.floor(rawCoins);
    if (!Number.isInteger(coinsAmount) || coinsAmount < 10) {
      return res.status(400).json({
        success: false,
        message: "အနည်းဆုံး 10 Coins (MMK 10) မှ စတင်တောင်းဆိုနိုင်ပါသည်",
      });
    }

    const amountMMK =
      req.body?.amountMMK !== undefined && req.body?.amountMMK !== ""
        ? Math.max(0, Number(req.body.amountMMK))
        : coinsAmount;

    const senderPhone = String(req.body?.senderPhone || "").trim();
    const transactionRef = String(req.body?.transactionRef || "").trim();
    if (!senderPhone || !transactionRef) {
      return res.status(400).json({
        success: false,
        message: "ဖုန်းနံပါတ်နှင့် Transaction Reference ထည့်သွင်းပါ",
      });
    }

    const paymentMethod = String(
      req.body?.paymentMethod || req.body?.provider || "kpay"
    )
      .trim()
      .toLowerCase();
    const referenceCode = String(req.body?.referenceCode || "").trim();
    const note = String(req.body?.note || "").trim();

    const userDoc = await userModel
      .findById(userId)
      .select("name email")
      .lean();

    const hasFile = Boolean(req.file && req.file.buffer && req.file.buffer.length > 0);

    const created = await coinTopupModel.create({
      userId,
      userName: userDoc?.name || "",
      userEmail: userDoc?.email || "",
      paymentMethod,
      provider: paymentMethod,
      coinsAmount,
      amountMMK,
      senderPhone,
      transactionRef,
      referenceCode,
      note,
      screenshot: hasFile ? `db-buffer:${req.file.originalname || "slip"}` : "",
      screenshotData: hasFile ? req.file.buffer : undefined,
      screenshotType: hasFile ? req.file.mimetype || "image/jpeg" : "",
      status: "pending",
    });

    const formatted = formatTopupItem(created);

    return res.status(201).json({
      success: true,
      message: "Top-Up Request ပို့ပြီးပါပြီ။ Admin အတည်ပြုပြီးနောက် Coin ထည့်ပေးပါမည်။",
      data: formatted,
      request: formatted,
    });
  } catch (err) {
    console.error("createCoinTopupRequest error:", err);
    return res.status(500).json({
      success: false,
      message: err?.message || "Top-Up Request တင်ရာတွင် အမှားရှိပါသည်",
    });
  }
};

// GET /api/coin-topup/my-requests
const getMyCoinTopupRequests = async (req, res) => {
  try {
    const userId = req.userId || req.body?.userId;
    if (!userId || !isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const docs = await coinTopupModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .lean();

    const formatted = docs.map((d) => formatTopupItem(d));

    return res.json({
      success: true,
      data: formatted,
      requests: formatted,
    });
  } catch (err) {
    console.error("getMyCoinTopupRequests error:", err);
    return res.status(500).json({
      success: false,
      message: "Request စာရင်း ဖတ်၍မရပါ",
    });
  }
};

// GET /api/coin-topup/screenshot/:id
const getCoinTopupScreenshot = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({
        success: false,
        message: "Screenshot not found",
      });
    }

    const doc = await coinTopupModel
      .findById(id)
      .select("screenshotData screenshotType")
      .lean();

    if (!doc || !doc.screenshotData || doc.screenshotData.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Screenshot not found",
      });
    }

    const buffer = Buffer.isBuffer(doc.screenshotData)
      ? doc.screenshotData
      : doc.screenshotData?.buffer
      ? Buffer.from(doc.screenshotData.buffer)
      : Buffer.from(doc.screenshotData);

    const contentType = doc.screenshotType || "image/jpeg";
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.status(200).send(buffer);
  } catch (err) {
    console.error("getCoinTopupScreenshot error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load screenshot",
    });
  }
};

// GET /api/coin-topup/admin/list
const adminListCoinTopupRequests = async (req, res) => {
  try {
    const docs = await coinTopupModel
      .find({})
      .sort({ createdAt: -1 })
      .lean();

    const userIds = [
      ...new Set(
        docs
          .map((d) => String(d.userId || ""))
          .filter((id) => isValidObjectId(id))
      ),
    ];

    const users =
      userIds.length > 0
        ? await userModel
            .find({ _id: { $in: userIds } })
            .select("name email")
            .lean()
        : [];

    const userMap = new Map(users.map((u) => [String(u._id), u]));
    const formatted = docs.map((d) => formatTopupItem(d, userMap));

    return res.json({
      success: true,
      data: formatted,
      requests: formatted,
    });
  } catch (err) {
    console.error("adminListCoinTopupRequests error:", err);
    return res.status(500).json({
      success: false,
      message: "Top-Up Request စာရင်း ဖတ်၍မရပါ",
    });
  }
};

// POST /api/coin-topup/admin/approve
const adminApproveCoinTopupRequest = async (req, res) => {
  try {
    const requestId = req.body?.requestId || req.body?.id;
    if (!isValidObjectId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request ID",
      });
    }

    const topup = await coinTopupModel.findById(requestId);
    if (!topup) {
      return res.status(404).json({
        success: false,
        message: "Top-Up Request မတွေ့ပါ",
      });
    }

    if (topup.status === "approved") {
      return res.json({
        success: true,
        message: "ဤ Request ကို အတည်ပြုပြီးသား ဖြစ်ပါသည်",
      });
    }

    const coinsToCredit = Math.max(0, Number(topup.coinsAmount || 0));
    if (coinsToCredit > 0 && isValidObjectId(topup.userId)) {
      await userModel.findByIdAndUpdate(topup.userId, {
        $inc: { coins: coinsToCredit },
      });
    }

    topup.status = "approved";
    topup.reviewedBy = req.userId || undefined;
    topup.reviewedAt = new Date();
    await topup.save();

    return res.json({
      success: true,
      message: `Top-Up ကို အတည်ပြုပြီး Coin ${coinsToCredit.toLocaleString()} ထည့်ပေးပြီးပါပြီ`,
      data: formatTopupItem(topup),
    });
  } catch (err) {
    console.error("adminApproveCoinTopupRequest error:", err);
    return res.status(500).json({
      success: false,
      message: "Approve လုပ်ရာတွင် အမှားရှိပါသည်",
    });
  }
};

// POST /api/coin-topup/admin/reject
const adminRejectCoinTopupRequest = async (req, res) => {
  try {
    const requestId = req.body?.requestId || req.body?.id;
    if (!isValidObjectId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request ID",
      });
    }

    const topup = await coinTopupModel.findById(requestId);
    if (!topup) {
      return res.status(404).json({
        success: false,
        message: "Top-Up Request မတွေ့ပါ",
      });
    }

    topup.status = "rejected";
    topup.reviewedBy = req.userId || undefined;
    topup.reviewedAt = new Date();
    await topup.save();

    return res.json({
      success: true,
      message: "Top-Up Request ကို ငြင်းပယ်ပြီးပါပြီ",
      data: formatTopupItem(topup),
    });
  } catch (err) {
    console.error("adminRejectCoinTopupRequest error:", err);
    return res.status(500).json({
      success: false,
      message: "Reject လုပ်ရာတွင် အမှားရှိပါသည်",
    });
  }
};

// POST /api/coin-topup/admin/delete
const adminDeleteCoinTopupRequest = async (req, res) => {
  try {
    const requestId = req.body?.requestId || req.body?.id;
    if (!isValidObjectId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request ID",
      });
    }

    const deleted = await coinTopupModel.findByIdAndDelete(requestId);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Top-Up Request မတွေ့ပါ",
      });
    }

    return res.json({
      success: true,
      message: "Top-Up Request ကို ဖျက်ပြီးပါပြီ",
    });
  } catch (err) {
    console.error("adminDeleteCoinTopupRequest error:", err);
    return res.status(500).json({
      success: false,
      message: "Delete လုပ်ရာတွင် အမှားရှိပါသည်",
    });
  }
};

export {
  createCoinTopupRequest,
  getMyCoinTopupRequests,
  getCoinTopupScreenshot,
  adminListCoinTopupRequests,
  adminApproveCoinTopupRequest,
  adminRejectCoinTopupRequest,
  adminDeleteCoinTopupRequest,
};