// routes/economyConfigRoute.js
import express from "express";
import authMiddleware from "../middleware/auth.js";
import {
  getEconomyConfig,
  updateTaxRate,
} from "../controllers/economyConfigController.js";

const economyConfigRouter = express.Router();

economyConfigRouter.get("/config", getEconomyConfig);
economyConfigRouter.post("/config/tax", authMiddleware, updateTaxRate);

export default economyConfigRouter;