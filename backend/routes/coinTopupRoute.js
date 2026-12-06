import express from "express";
import multer from "multer";
import authMiddleware from "../middleware/auth.js";
import {
  createCoinTopupRequest,
  getMyCoinTopupRequests,
  getCoinTopupScreenshot,
  adminListCoinTopupRequests,
  adminApproveCoinTopupRequest,
  adminRejectCoinTopupRequest,
  adminDeleteCoinTopupRequest,
} from "../controllers/coinTopupController.js";

const coinTopupRouter = express.Router();

// Store screenshot in RAM buffer so controller can save it to MongoDB
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB limit
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"), false);
    }
  },
});

const handleScreenshotUpload = (req, res, next) => {
  upload.single("screenshot")(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: "Screenshot ဆိုဒ် ကြီးလွန်းနေပါသည် (Max 20MB)",
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || "Screenshot upload error",
      });
    }
    next();
  });
};

coinTopupRouter.post(
  "/request",
  authMiddleware,
  handleScreenshotUpload,
  createCoinTopupRequest
);
coinTopupRouter.get("/my-requests", authMiddleware, getMyCoinTopupRequests);
coinTopupRouter.get("/screenshot/:id", getCoinTopupScreenshot);
coinTopupRouter.get("/admin/list", authMiddleware, adminListCoinTopupRequests);
coinTopupRouter.post(
  "/admin/approve",
  authMiddleware,
  adminApproveCoinTopupRequest
);
coinTopupRouter.post(
  "/admin/reject",
  authMiddleware,
  adminRejectCoinTopupRequest
);
coinTopupRouter.post(
  "/admin/delete",
  authMiddleware,
  adminDeleteCoinTopupRequest
);

export default coinTopupRouter;