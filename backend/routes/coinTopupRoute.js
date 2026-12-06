import express from "express";
import multer from "multer";
import authMiddleware from "../middleware/auth.js";
import {
  createCoinTopupRequest,
  getMyCoinTopupRequests,
  adminListCoinTopupRequests,
  adminApproveCoinTopupRequest,
  adminRejectCoinTopupRequest,
} from "../controllers/coinTopupController.js";

const coinTopupRouter = express.Router();

const storage = multer.diskStorage({
  destination: "uploads",
  filename: (_req, file, cb) => {
    cb(null, `${Date.now()}_${file.originalname}`);
  },
});
const upload = multer({ storage });

coinTopupRouter.post("/request", authMiddleware, upload.single("screenshot"), createCoinTopupRequest);
coinTopupRouter.get("/my-requests", authMiddleware, getMyCoinTopupRequests);
coinTopupRouter.get("/admin/list", authMiddleware, adminListCoinTopupRequests);
coinTopupRouter.post("/admin/approve", authMiddleware, adminApproveCoinTopupRequest);
coinTopupRouter.post("/admin/reject", authMiddleware, adminRejectCoinTopupRequest);

export default coinTopupRouter;