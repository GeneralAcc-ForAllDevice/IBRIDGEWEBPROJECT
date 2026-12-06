// routes/coinCashoutRoute.js
import express from "express";
import authMiddleware from "../middleware/auth.js";
import {
  createCoinCashoutRequest,
  getMyCoinCashoutRequests,
  adminListCoinCashoutRequests,
  adminApproveCoinCashoutRequest,
  adminRejectCoinCashoutRequest,
} from "../controllers/coinCashoutController.js";

const coinCashoutRouter = express.Router();

coinCashoutRouter.post("/request", authMiddleware, createCoinCashoutRequest);
coinCashoutRouter.get("/my-requests", authMiddleware, getMyCoinCashoutRequests);
coinCashoutRouter.get("/admin/list", authMiddleware, adminListCoinCashoutRequests);
coinCashoutRouter.post(
  "/admin/approve",
  authMiddleware,
  adminApproveCoinCashoutRequest
);
coinCashoutRouter.post(
  "/admin/reject",
  authMiddleware,
  adminRejectCoinCashoutRequest
);

export default coinCashoutRouter;