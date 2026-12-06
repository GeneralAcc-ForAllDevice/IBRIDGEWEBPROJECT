import express from "express";
import authMiddleware from "../middleware/auth.js";
import {
  grantCoinsToAllUsers,
  grantCoinsToSingleUser,
  listUsersWithCoins,
} from "../controllers/adminCoinController.js";

const adminCoinRouter = express.Router();

adminCoinRouter.get("/users", authMiddleware, listUsersWithCoins);
adminCoinRouter.post("/grant-all", authMiddleware, grantCoinsToAllUsers);
adminCoinRouter.post("/grant-user", authMiddleware, grantCoinsToSingleUser);

export default adminCoinRouter;