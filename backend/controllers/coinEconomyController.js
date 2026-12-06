import mongoose from "mongoose";
import userModel from "../models/userModel.js";
import orderModel from "../models/orderModel.js";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const resolveUserId = (req) =>
  req.userId ||
  req.user?._id ||
  req.user?.id ||
  req.body?.userId ||
  req.body?.id ||
  "";

// POST /api/coins/transfer
export const transferCoinsUserToUser = async (req, res) => {
  try {
    const senderId = resolveUserId(req);
    const { recipientIdentifier, recipientId, amount, note } = req.body || {};
    const coinAmount = Math.floor(Number(amount || 0));

    if (!senderId) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }
    if (!Number.isInteger(coinAmount) || coinAmount < 1) {
      return res.status(400).json({
        success: false,
        message: "Transfer amount must be at least 1 Coin (1 MMK)",
      });
    }

    const cleanIdentifier = String(recipientIdentifier || recipientId || "").trim();
    if (!cleanIdentifier) {
      return res.status(400).json({
        success: false,
        message: "Recipient email or user ID is required",
      });
    }

    const recipientFilter = mongoose.Types.ObjectId.isValid(cleanIdentifier)
      ? { $or: [{ _id: cleanIdentifier }, { email: cleanIdentifier.toLowerCase() }] }
      : { email: cleanIdentifier.toLowerCase() };

    const recipient = await userModel
      .findOne(recipientFilter)
      .select("name email coins");

    if (!recipient) {
      return res.status(404).json({ success: false, message: "Recipient user not found" });
    }

    if (String(recipient._id) === String(senderId)) {
      return res.status(400).json({
        success: false,
        message: "Cannot transfer coins to your own account",
      });
    }

    const cleanNote = note ? ` — ${String(note).trim()}` : "";

    // 1. Atomically deduct from sender only if coins >= coinAmount
    const sender = await userModel
      .findOneAndUpdate(
        { _id: senderId, coins: { $gte: coinAmount } },
        {
          $inc: { coins: -coinAmount },
          $push: {
            coinLogs: {
              amount: -coinAmount,
              reason: `Sent ${coinAmount} Coins (MMK ${
                coinAmount * RATE_MMK_PER_COIN
              }) to ${recipient.name || recipient.email}${cleanNote}`,
              createdAt: new Date(),
            },
          },
        },
        { new: true }
      )
      .select("name email coins");

    if (!sender) {
      return res.status(400).json({ success: false, message: "Insufficient Coin balance" });
    }

    // 2. Credit recipient; if this fails, refund sender
    const updatedRecipient = await userModel
      .findByIdAndUpdate(
        recipient._id,
        {
          $inc: { coins: coinAmount },
          $push: {
            coinLogs: {
              amount: coinAmount,
              reason: `Received ${coinAmount} Coins (MMK ${
                coinAmount * RATE_MMK_PER_COIN
              }) from ${sender.name || sender.email}${cleanNote}`,
              createdAt: new Date(),
            },
          },
        },
        { new: true }
      )
      .select("name email coins");

    if (!updatedRecipient) {
      await userModel.findByIdAndUpdate(senderId, {
        $inc: { coins: coinAmount },
        $push: {
          coinLogs: {
            amount: coinAmount,
            reason: `Refunded ${coinAmount} Coins (failed transfer to ${cleanIdentifier})`,
            createdAt: new Date(),
          },
        },
      });
      return res.status(500).json({
        success: false,
        message: "Failed to credit recipient; sender balance refunded",
      });
    }

    return res.json({
      success: true,
      message: `Transferred MMK ${(
        coinAmount * RATE_MMK_PER_COIN
      ).toLocaleString()} (${coinAmount.toLocaleString()} Coins) to ${
        updatedRecipient.name || updatedRecipient.email
      }`,
      data: {
        transferredCoins: coinAmount,
        transferredMMK: coinAmount * RATE_MMK_PER_COIN,
        senderCoins: sender.coins,
        recipient: {
          _id: updatedRecipient._id,
          name: updatedRecipient.name,
          email: updatedRecipient.email,
          coins: updatedRecipient.coins,
        },
      },
    });
  } catch (error) {
    console.error("transferCoinsUserToUser error:", error);
    return res.status(500).json({ success: false, message: "Failed to transfer coins" });
  }
};

// POST /api/coins/buy-order
export const placeOrderWithCoins = async (req, res) => {
  try {
    const userId = resolveUserId(req);
    const { items, amount, address } = req.body || {};
    const totalCoinsNeeded = Math.ceil(Number(amount || 0));

    if (!userId) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: "Cart items are required" });
    }
    if (!Number.isFinite(totalCoinsNeeded) || totalCoinsNeeded <= 0) {
      return res.status(400).json({ success: false, message: "Invalid order amount" });
    }

    // 1. Atomically deduct coins & clear cart only if coins >= totalCoinsNeeded
    const updatedUser = await userModel
      .findOneAndUpdate(
        { _id: userId, coins: { $gte: totalCoinsNeeded } },
        {
          $inc: { coins: -totalCoinsNeeded },
          $set: { cartData: {} },
          $push: {
            coinLogs: {
              amount: -totalCoinsNeeded,
              reason: `Product Order Paid with Coins (MMK ${
                totalCoinsNeeded * RATE_MMK_PER_COIN
              } • ${totalCoinsNeeded} Coins)`,
              createdAt: new Date(),
            },
          },
        },
        { new: true }
      )
      .select("coins");

    if (!updatedUser) {
      return res.status(400).json({
        success: false,
        message: `Insufficient Coins. Need MMK ${(
          totalCoinsNeeded * RATE_MMK_PER_COIN
        ).toLocaleString()} (${totalCoinsNeeded.toLocaleString()} Coins)`,
      });
    }

    // 2. Create order; if order creation fails, refund coins
    try {
      const createdOrder = await orderModel.create({
        userId,
        items,
        amount: totalCoinsNeeded * RATE_MMK_PER_COIN,
        coinsSpent: totalCoinsNeeded,
        address: address || {},
        paymentMethod: "coins",
        payment: true,
        status: "Order Processing",
      });

      return res.status(201).json({
        success: true,
        message: `Order placed using MMK ${(
          totalCoinsNeeded * RATE_MMK_PER_COIN
        ).toLocaleString()} (${totalCoinsNeeded.toLocaleString()} Coins)`,
        data: {
          order: createdOrder,
          coins: updatedUser.coins,
        },
      });
    } catch (orderErr) {
      await userModel.findByIdAndUpdate(userId, {
        $inc: { coins: totalCoinsNeeded },
        $push: {
          coinLogs: {
            amount: totalCoinsNeeded,
            reason: `Refunded ${totalCoinsNeeded} Coins (order creation failed)`,
            createdAt: new Date(),
          },
        },
      });
      throw orderErr;
    }
  } catch (error) {
    console.error("placeOrderWithCoins error:", error);
    return res.status(500).json({ success: false, message: "Failed to place order with coins" });
  }
};