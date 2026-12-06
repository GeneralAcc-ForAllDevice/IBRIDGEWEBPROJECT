// routes/coinPurchaseRoute.js
import express from "express";
import authMiddleware from "../middleware/auth.js";
import {
  getCheckoutQuote,
  updateSellerDeliveryFee,
  purchaseProductWithCoinsToSeller,
  getSellerCoinOrders,
} from "../controllers/coinPurchaseController.js";

const coinPurchaseRouter = express.Router();

coinPurchaseRouter.post("/checkout-quote", getCheckoutQuote);
coinPurchaseRouter.post(
  "/seller-delivery-fee",
  authMiddleware,
  updateSellerDeliveryFee
);
coinPurchaseRouter.post(
  "/purchase-from-seller",
  authMiddleware,
  purchaseProductWithCoinsToSeller
);
coinPurchaseRouter.get("/seller-orders", authMiddleware, getSellerCoinOrders);

export default coinPurchaseRouter;