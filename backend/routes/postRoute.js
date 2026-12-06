import express from "express";
import multer from "multer";
import {
  createPost,
  uploadPostChunk,
  completePostChunkUpload,
  getPostMedia,
  listPosts,
  deletePost,
} from "../controllers/postController.js";

const postRouter = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

postRouter.get("/list", listPosts);
postRouter.get("/media/:fileId", getPostMedia);
postRouter.post("/create", upload.single("media"), createPost);
postRouter.post("/upload-chunk", upload.single("chunk"), uploadPostChunk);
postRouter.post("/upload-complete", completePostChunkUpload);
postRouter.post("/delete", deletePost);

export default postRouter;