import express from "express";
import multer from "multer";
import {
  addFood,
  listFood,
  userFoods,
  removeFood,
  getFoodImage,
  addFoodComment,
} from "../controllers/foodController.js";

const foodRouter = express.Router();

// Store uploaded file in memory so image buffer + mimetype can be saved directly to MongoDB
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"), false);
    }
  },
});

const handleImageUpload = (req, res, next) => {
  upload.single("image")(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: "ပုံဆိုဒ် ကြီးလွန်းနေပါသည် (Max 20MB)",
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || "Image upload error",
      });
    }
    next();
  });
};

foodRouter.post("/add", handleImageUpload, addFood);
foodRouter.get("/list", listFood);
foodRouter.get("/image/:id", getFoodImage);
foodRouter.post("/user-list", userFoods);
foodRouter.post("/remove", removeFood);
foodRouter.post("/comment", addFoodComment);

export default foodRouter;