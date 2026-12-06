import express from "express";
import authMiddleware from "../middleware/auth.js";
import {
  transferCoinsUserToUser,
  placeOrderWithCoins,
} from "../controllers/coinEconomyController.js";

const coinEconomyRouter = express.Router();

coinEconomyRouter.post("/transfer", authMiddleware, transferCoinsUserToUser);
coinEconomyRouter.post("/buy-order", authMiddleware, placeOrderWithCoins);

export default coinEconomyRouter;