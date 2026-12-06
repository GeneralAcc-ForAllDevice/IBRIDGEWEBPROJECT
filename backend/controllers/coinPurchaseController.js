// controllers/coinPurchaseController.js
import mongoose from "mongoose";
import userModel from "../models/userModel.js";
import orderModel from "../models/orderModel.js";
import foodModel from "../models/foodModel.js";
import { getOrCreateEconomyConfig } from "./economyConfigController.js";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const resolveUserId = (req) =>
  req.userId ||
  req.user?._id ||
  req.user?.id ||
  req.body?.userId ||
  req.body?.id ||
  "";

async function resolveSellerForOrder(items = []) {
  const productIds = items
    .map((item) => item?._id || item?.productId || item?.id)
    .filter((id) => id && mongoose.Types.ObjectId.isValid(String(id)));

  let sellerId = null;

  if (productIds.length > 0 && foodModel) {
    const products = await foodModel
      .find({ _id: { $in: productIds } })
      .select("sellerId userId ownerId createdBy")
      .lean();

    const sellerIds = [
      ...new Set(
        products
          .map(
            (p) => p.sellerId || p.userId || p.ownerId || p.createdBy || ""
          )
          .filter(Boolean)
          .map(String)
      ),
    ];

    if (
      sellerIds.length === 1 &&
      mongoose.Types.ObjectId.isValid(sellerIds[0])
    ) {
      sellerId = sellerIds[0];
    }
  }

  if (!sellerId) {
    const adminSeller = await userModel
      .findOne({ role: "admin" })
      .select("_id")
      .lean();
    if (adminSeller?._id) {
      sellerId = String(adminSeller._id);
    }
  }

  return sellerId;
}

// POST /api/coins/checkout-quote
export const getCheckoutQuote = async (req, res) => {
  try {
    const { items = [], sellerId: explicitSellerId } = req.body || {};
    const sellerId =
      explicitSellerId &&
      mongoose.Types.ObjectId.isValid(String(explicitSellerId))
        ? String(explicitSellerId)
        : await resolveSellerForOrder(items);

    const [sellerDoc, economyConfig] = await Promise.all([
      sellerId
        ? userModel.findById(sellerId).select("name deliveryFee").lean()
        : null,
      getOrCreateEconomyConfig(),
    ]);

    const deliveryFee = Math.max(
      0,
      Math.round(Number(sellerDoc?.deliveryFee ?? 2000))
    );
    const taxPercent = Math.max(
      0,
      Math.min(100, Number(economyConfig?.taxPercent ?? 0))
    );

    return res.json({
      success: true,
      data: {
        sellerId: sellerId || "",
        sellerName: sellerDoc?.name || "Store",
        deliveryFee,
        taxPercent,
      },
    });
  } catch (error) {
    console.error("getCheckoutQuote error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to fetch delivery fee quote" });
  }
};

// POST /api/coins/seller-delivery-fee
export const updateSellerDeliveryFee = async (req, res) => {
  try {
    const sellerId = resolveUserId(req);
    if (!sellerId) {
      return res
        .status(401)
        .json({ success: false, message: "Not Authorized Login Again" });
    }

    const rawFee = Number(req.body?.deliveryFee);
    if (!Number.isFinite(rawFee) || rawFee < 0) {
      return res.status(400).json({
        success: false,
        message: "Delivery fee must be 0 or greater",
      });
    }

    const fee = Math.round(rawFee);
    const updatedUser = await userModel
      .findByIdAndUpdate(
        sellerId,
        { $set: { deliveryFee: fee } },
        { new: true }
      )
      .select("deliveryFee name email");

    if (!updatedUser) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    return res.json({
      success: true,
      message: `Delivery fee updated to MMK ${fee.toLocaleString()} (${fee.toLocaleString()} Coins)`,
      data: { deliveryFee: updatedUser.deliveryFee },
    });
  } catch (error) {
    console.error("updateSellerDeliveryFee error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update delivery fee" });
  }
};

// POST /api/coins/purchase-from-seller
export const purchaseProductWithCoinsToSeller = async (req, res) => {
  try {
    const buyerId = resolveUserId(req);
    const { items, address, sellerId: explicitSellerId } = req.body || {};

    if (!buyerId) {
      return res
        .status(401)
        .json({ success: false, message: "Not Authorized Login Again" });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Cart items are required" });
    }

    const sellerId =
      explicitSellerId &&
      mongoose.Types.ObjectId.isValid(String(explicitSellerId))
        ? String(explicitSellerId)
        : await resolveSellerForOrder(items);

    if (!sellerId) {
      return res.status(400).json({
        success: false,
        message: "Seller account not found for this purchase",
      });
    }

    if (String(sellerId) === String(buyerId)) {
      return res.status(400).json({
        success: false,
        message: "Cannot pay coins to your own seller account for a purchase",
      });
    }

    const [sellerDoc, economyConfig] = await Promise.all([
      userModel.findById(sellerId).select("name email deliveryFee"),
      getOrCreateEconomyConfig(),
    ]);

    if (!sellerDoc) {
      return res
        .status(404)
        .json({ success: false, message: "Seller user not found" });
    }

    const subtotalCoins = Math.ceil(
      items.reduce((sum, item) => {
        const price = Math.max(0, Number(item?.price || 0));
        const qty = Math.max(1, Number(item?.quantity || 1));
        return sum + price * qty;
      }, 0)
    );

    if (!Number.isFinite(subtotalCoins) || subtotalCoins < 1) {
      return res.status(400).json({
        success: false,
        message: "Order subtotal must be at least 1 Coin (1 MMK)",
      });
    }

    const deliveryFeeCoins = Math.max(
      0,
      Math.round(Number(sellerDoc.deliveryFee ?? 2000))
    );
    const totalCoinsNeeded = subtotalCoins + deliveryFeeCoins;
    const totalAmountMMK = totalCoinsNeeded * RATE_MMK_PER_COIN;

    const taxPercent = Math.max(
      0,
      Math.min(100, Number(economyConfig?.taxPercent ?? 0))
    );
    const calculatedTaxCoins = Math.round((subtotalCoins * taxPercent) / 100);

    let adminRecipientId = null;
    if (
      economyConfig?.adminUserId &&
      mongoose.Types.ObjectId.isValid(String(economyConfig.adminUserId))
    ) {
      adminRecipientId = String(economyConfig.adminUserId);
    } else {
      const fallbackAdmin = await userModel
        .findOne({ role: "admin" })
        .select("_id")
        .lean();
      if (fallbackAdmin?._id) {
        adminRecipientId = String(fallbackAdmin._id);
      }
    }

    const shouldCreditAdminTax =
      calculatedTaxCoins > 0 &&
      adminRecipientId &&
      String(adminRecipientId) !== String(sellerId);

    const taxCoinsToAdmin = shouldCreditAdminTax ? calculatedTaxCoins : 0;
    const sellerNetCoins = Math.max(0, totalCoinsNeeded - taxCoinsToAdmin);

    const buyerNote = `Paid ${totalCoinsNeeded} Coins (MMK ${totalAmountMMK.toLocaleString()}) to Seller ${
      sellerDoc.name || sellerDoc.email
    } (Delivery: ${deliveryFeeCoins} Coins)`;

    // 1. Atomically deduct totalCoinsNeeded from buyer
    const updatedBuyer = await userModel
      .findOneAndUpdate(
        { _id: buyerId, coins: { $gte: totalCoinsNeeded } },
        {
          $inc: { coins: -totalCoinsNeeded },
          $set: { cartData: {} },
          $push: {
            coinLogs: {
              amount: -totalCoinsNeeded,
              type: "spend",
              note: buyerNote,
              reason: buyerNote,
              createdAt: new Date(),
            },
          },
        },
        { new: true }
      )
      .select("name email coins");

    if (!updatedBuyer) {
      return res.status(400).json({
        success: false,
        message: `Insufficient Coin balance. Need MMK ${totalAmountMMK.toLocaleString()} (${totalCoinsNeeded.toLocaleString()} Coins)`,
      });
    }

    // 2. Credit sellerNetCoins to seller (after admin tax deduction)
    const sellerNote = `Sold order (${totalCoinsNeeded} Coins incl. ${deliveryFeeCoins} delivery) - Admin Tax ${taxPercent}% (${taxCoinsToAdmin} Coins) = +${sellerNetCoins} Coins`;
    const updatedSeller = await userModel
      .findByIdAndUpdate(
        sellerId,
        {
          $inc: { coins: sellerNetCoins },
          $push: {
            coinLogs: {
              amount: sellerNetCoins,
              type: "reward",
              note: sellerNote,
              reason: sellerNote,
              createdAt: new Date(),
            },
          },
        },
        { new: true }
      )
      .select("name email coins");

    if (!updatedSeller) {
      await userModel.findByIdAndUpdate(buyerId, {
        $inc: { coins: totalCoinsNeeded },
        $push: {
          coinLogs: {
            amount: totalCoinsNeeded,
            type: "refund",
            note: `Refunded ${totalCoinsNeeded} Coins (failed to credit seller)`,
            reason: `Refunded ${totalCoinsNeeded} Coins (failed to credit seller)`,
            createdAt: new Date(),
          },
        },
      });
      return res.status(500).json({
        success: false,
        message: "Failed to credit seller; buyer coin balance refunded",
      });
    }

    // 3. Credit taxCoinsToAdmin to admin
    let adminCredited = false;
    if (taxCoinsToAdmin > 0) {
      const adminTaxNote = `Admin Tax (${taxPercent}%) from Seller ${
        updatedSeller.name || updatedSeller.email
      }: +${taxCoinsToAdmin} Coins`;

      const updatedAdmin = await userModel.findByIdAndUpdate(
        adminRecipientId,
        {
          $inc: { coins: taxCoinsToAdmin },
          $push: {
            coinLogs: {
              amount: taxCoinsToAdmin,
              type: "reward",
              note: adminTaxNote,
              reason: adminTaxNote,
              createdAt: new Date(),
            },
          },
        },
        { new: true }
      );

      if (!updatedAdmin) {
        await userModel.findByIdAndUpdate(sellerId, {
          $inc: { coins: -sellerNetCoins },
          $push: {
            coinLogs: {
              amount: -sellerNetCoins,
              type: "spend",
              note: `Reversed ${sellerNetCoins} Coins (admin tax credit failed)`,
              reason: `Reversed ${sellerNetCoins} Coins (admin tax credit failed)`,
              createdAt: new Date(),
            },
          },
        });
        await userModel.findByIdAndUpdate(buyerId, {
          $inc: { coins: totalCoinsNeeded },
          $push: {
            coinLogs: {
              amount: totalCoinsNeeded,
              type: "refund",
              note: `Refunded ${totalCoinsNeeded} Coins (admin tax credit failed)`,
              reason: `Refunded ${totalCoinsNeeded} Coins (admin tax credit failed)`,
              createdAt: new Date(),
            },
          },
        });
        return res.status(500).json({
          success: false,
          message: "Failed to process admin tax; balances refunded",
        });
      }
      adminCredited = true;
    }

    // 4. Create order; rollback all balances if order creation fails
    try {
      const createdOrder = await orderModel.create({
        userId: buyerId,
        sellerId: updatedSeller._id,
        items,
        amount: totalAmountMMK,
        subtotalAmount: subtotalCoins * RATE_MMK_PER_COIN,
        deliveryFee: deliveryFeeCoins * RATE_MMK_PER_COIN,
        taxPercent,
        taxCoins: taxCoinsToAdmin,
        sellerNetCoins,
        coinsPaid: totalCoinsNeeded,
        address: address || {},
        paymentMethod: "coins_to_seller",
        payment: true,
        status: "Order Processing",
      });

      return res.status(201).json({
        success: true,
        message: `Paid MMK ${totalAmountMMK.toLocaleString()} (${totalCoinsNeeded.toLocaleString()} Coins) to ${
          updatedSeller.name || updatedSeller.email
        }`,
        data: {
          order: createdOrder,
          buyerCoins: updatedBuyer.coins,
          sellerCoins: updatedSeller.coins,
          sellerNetCoins,
          taxCoins: taxCoinsToAdmin,
          deliveryFeeCoins,
        },
      });
    } catch (orderError) {
      if (adminCredited) {
        await userModel.findByIdAndUpdate(adminRecipientId, {
          $inc: { coins: -taxCoinsToAdmin },
          $push: {
            coinLogs: {
              amount: -taxCoinsToAdmin,
              type: "spend",
              note: `Reversed ${taxCoinsToAdmin} Coins (order creation failed)`,
              reason: `Reversed ${taxCoinsToAdmin} Coins (order creation failed)`,
              createdAt: new Date(),
            },
          },
        });
      }

      await userModel.findByIdAndUpdate(sellerId, {
        $inc: { coins: -sellerNetCoins },
        $push: {
          coinLogs: {
            amount: -sellerNetCoins,
            type: "spend",
            note: `Reversed ${sellerNetCoins} Coins (order creation failed)`,
            reason: `Reversed ${sellerNetCoins} Coins (order creation failed)`,
            createdAt: new Date(),
          },
        },
      });

      await userModel.findByIdAndUpdate(buyerId, {
        $inc: { coins: totalCoinsNeeded },
        $push: {
          coinLogs: {
            amount: totalCoinsNeeded,
            type: "refund",
            note: `Refunded ${totalCoinsNeeded} Coins (order creation failed)`,
            reason: `Refunded ${totalCoinsNeeded} Coins (order creation failed)`,
            createdAt: new Date(),
          },
        },
      });

      throw orderError;
    }
  } catch (error) {
    console.error("purchaseProductWithCoinsToSeller error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to complete coin purchase to seller",
    });
  }
};

// GET /api/coins/seller-orders
export const getSellerCoinOrders = async (req, res) => {
  try {
    const sellerId = resolveUserId(req);
    if (!sellerId) {
      return res
        .status(401)
        .json({ success: false, message: "Not Authorized Login Again" });
    }

    const filter = {
      sellerId,
      paymentMethod: { $in: ["coins_to_seller", "coins"] },
    };

    const [orders, sellerDoc] = await Promise.all([
      orderModel.find(filter).sort({ createdAt: -1, _id: -1 }).lean(),
      userModel
        .findById(sellerId)
        .select("coins deliveryFee coinLogs name email")
        .lean(),
    ]);

    const totalNetCoinsEarned = orders.reduce((sum, order) => {
      const net = Number(
        order?.sellerNetCoins ??
          order?.coinsPaid ??
          Math.ceil(Number(order?.amount || 0) / RATE_MMK_PER_COIN)
      );
      return sum + (Number.isFinite(net) ? net : 0);
    }, 0);

    const totalTaxPaid = orders.reduce(
      (sum, order) => sum + Number(order?.taxCoins || 0),
      0
    );

    return res.json({
      success: true,
      data: {
        orders,
        totalCoinsEarned: totalNetCoinsEarned,
        totalMMKEarned: totalNetCoinsEarned * RATE_MMK_PER_COIN,
        totalTaxPaid,
        deliveryFee: Number(sellerDoc?.deliveryFee ?? 2000),
        currentCoins: Number(sellerDoc?.coins ?? 0),
      },
    });
  } catch (error) {
    console.error("getSellerCoinOrders error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load seller coin orders" });
  }
};