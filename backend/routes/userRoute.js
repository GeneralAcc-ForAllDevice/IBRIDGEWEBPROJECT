import express from "express";
import multer from "multer";
import authMiddleware from "../middleware/auth.js";
import {
  loginUser,
  registerUser,
  getUserProfile,
  updateUserProfile,
  getUserAvatar,
  listAllUsers,
  updateUserRole,
  deleteUserAccount,
  getUserCoins,
} from "../controllers/userController.js";

const userRouter = express.Router();

// Store avatar in RAM buffer so updateUserProfile can save it to MongoDB
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB limit
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"), false);
    }
  },
});

const handleAvatarUpload = (req, res, next) => {
  upload.single("avatar")(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: "Avatar ဆိုဒ် ကြီးလွန်းနေပါသည် (Max 10MB)",
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || "Avatar upload error",
      });
    }
    next();
  });
};

userRouter.post("/register", registerUser);
userRouter.post("/login", loginUser);

// Edit Profile, Avatar & Coin Routes
userRouter.get("/profile", authMiddleware, getUserProfile);
userRouter.get("/coins", authMiddleware, getUserCoins);
userRouter.get("/avatar/:id", getUserAvatar);
userRouter.post(
  "/update",
  authMiddleware,
  handleAvatarUpload,
  updateUserProfile
);

// Admin User Management Routes
userRouter.get("/admin/list", listAllUsers);
userRouter.post("/admin/role", updateUserRole);
userRouter.post("/admin/delete", deleteUserAccount);

export default userRouter;