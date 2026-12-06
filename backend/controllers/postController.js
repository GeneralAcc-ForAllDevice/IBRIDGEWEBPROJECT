import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import {
  getGridFSBucket,
  uploadBufferToGridFS,
  streamGridFSFile,
} from "../utils/gridfs.js";

const chunkStore = new Map();

const postSchema = new mongoose.Schema(
  {
    author: { type: String, default: "User" },
    userId: { type: String, default: "" },
    content: { type: String, default: "" },
    mediaType: { type: String, default: "image" },
    mediaFileId: { type: String, default: "" },
    fileName: { type: String, default: "" },
  },
  { timestamps: true }
);

const postModel = mongoose.models.post || mongoose.model("post", postSchema);

const decodeTokenPayload = (req) => {
  try {
    const rawToken =
      req.headers?.token ||
      req.headers?.authorization?.replace(/^Bearer\s+/i, "");
    if (!rawToken || !process.env.JWT_SECRET) return null;
    return jwt.verify(rawToken, process.env.JWT_SECRET);
  } catch {
    return null;
  }
};

const extractUserIdFromToken = (req) => {
  const decoded = decodeTokenPayload(req);
  const uid = decoded?.id || decoded?._id || decoded?.userId;
  return uid ? String(uid).trim() : "";
};

const isAdminRequest = async (req) => {
  const decoded = decodeTokenPayload(req);
  if (decoded?.role === "admin" || decoded?.isAdmin === true) {
    return true;
  }
  if (req.body?.role === "admin" || req.body?.isAdmin === true) {
    return true;
  }

  const uid = extractUserIdFromToken(req) || String(req.body?.userId || "").trim();
  if (uid && mongoose.Types.ObjectId.isValid(uid) && mongoose.connection?.db) {
    try {
      const userDoc = await mongoose.connection.db
        .collection("users")
        .findOne({ _id: new mongoose.Types.ObjectId(uid) }, { projection: { role: 1 } });
      if (userDoc?.role === "admin") {
        return true;
      }
    } catch {
      // ignore lookup error
    }
  }
  return false;
};

const listPosts = async (req, res) => {
  try {
    const posts = await postModel.find({}).sort({ createdAt: -1 });
    return res.json({ success: true, data: posts });
  } catch (error) {
    console.error("listPosts error:", error);
    return res.json({
      success: false,
      message: `Posts ယူရာတွင် အမှားရှိပါသည်: ${error.message}`,
    });
  }
};

const getPostMedia = async (req, res) => {
  try {
    return streamGridFSFile(req.params.fileId, req, res);
  } catch (error) {
    console.error("getPostMedia error:", error);
    if (!res.headersSent) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }
};

const createPost = async (req, res) => {
  try {
    const tokenUserId = extractUserIdFromToken(req);
    const author = String(req.body?.author || "").trim() || "User";
    const userId = String(req.body?.userId || tokenUserId || "").trim();
    const content = String(req.body?.content || "").trim();
    const mediaType = String(
      req.body?.mediaType ||
        (req.file?.mimetype?.startsWith("video/") ? "video" : "image")
    ).trim();

    if (!content && !req.file) {
      return res.json({
        success: false,
        message: "စာ သို့မဟုတ် ပုံ/ဗီဒီယို တစ်ခုခု ထည့်ပါ",
      });
    }

    let mediaFileId = "";
    let fileName = "";

    if (req.file && req.file.buffer) {
      const uploaded = await uploadBufferToGridFS(
        req.file.buffer,
        req.file.originalname || `media_${Date.now()}`,
        req.file.mimetype || "application/octet-stream",
        { userId, mediaType }
      );
      mediaFileId = String(uploaded._id);
      fileName = req.file.originalname || "";
    }

    const newPost = new postModel({
      author,
      userId,
      content,
      mediaType,
      mediaFileId,
      fileName,
    });

    await newPost.save();
    return res.json({ success: true, data: newPost });
  } catch (error) {
    console.error("createPost error:", error);
    return res.json({
      success: false,
      message: `Post တင်ရာတွင် အမှားရှိပါသည်: ${error.message}`,
    });
  }
};

const uploadPostChunk = async (req, res) => {
  try {
    const uploadId = String(req.body?.uploadId || "").trim();
    const chunkIndex = Number(req.body?.chunkIndex);

    if (
      !uploadId ||
      Number.isNaN(chunkIndex) ||
      chunkIndex < 0 ||
      !req.file?.buffer
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid chunk payload",
      });
    }

    if (!chunkStore.has(uploadId)) {
      chunkStore.set(uploadId, new Map());
    }
    chunkStore.get(uploadId).set(chunkIndex, req.file.buffer);

    return res.json({ success: true, chunkIndex });
  } catch (error) {
    console.error("uploadPostChunk error:", error);
    return res.status(500).json({
      success: false,
      message: `Chunk upload error: ${error.message}`,
    });
  }
};

const completePostChunkUpload = async (req, res) => {
  try {
    const tokenUserId = extractUserIdFromToken(req);
    const uploadId = String(req.body?.uploadId || "").trim();
    const totalChunks = Number(req.body?.totalChunks || 0);
    const fileName = String(req.body?.fileName || "video.mp4").trim();
    const author = String(req.body?.author || "").trim() || "User";
    const userId = String(req.body?.userId || tokenUserId || "").trim();
    const content = String(req.body?.content || "").trim();

    const partsMap = chunkStore.get(uploadId);
    if (!partsMap || totalChunks <= 0 || partsMap.size < totalChunks) {
      return res.status(400).json({
        success: false,
        message: `Chunks မပြည့်စုံသေးပါ (${partsMap?.size || 0}/${totalChunks})`,
      });
    }

    const orderedBuffers = [];
    for (let i = 0; i < totalChunks; i += 1) {
      const partBuf = partsMap.get(i);
      if (!partBuf) {
        return res.status(400).json({
          success: false,
          message: `Missing chunk ${i}`,
        });
      }
      orderedBuffers.push(partBuf);
    }

    const mergedBuffer = Buffer.concat(orderedBuffers);
    chunkStore.delete(uploadId);

    const ext = fileName.split(".").pop()?.toLowerCase();
    const mimeMap = {
      mp4: "video/mp4",
      webm: "video/webm",
      mov: "video/quicktime",
      mkv: "video/x-matroska",
    };
    const contentType = mimeMap[ext] || "video/mp4";

    const uploadedFile = await uploadBufferToGridFS(
      mergedBuffer,
      fileName,
      contentType,
      { userId, mediaType: "video" }
    );

    const newPost = new postModel({
      author,
      userId,
      content,
      mediaType: "video",
      mediaFileId: String(uploadedFile._id),
      fileName,
    });

    await newPost.save();
    return res.json({ success: true, data: newPost });
  } catch (error) {
    console.error("completePostChunkUpload error:", error);
    return res.status(500).json({
      success: false,
      message: `Video ကို MongoDB ထဲ သိမ်းရာတွင် အမှားရှိပါသည်: ${error.message}`,
    });
  }
};

const deletePost = async (req, res) => {
  try {
    const tokenUserId = extractUserIdFromToken(req);
    const requesterId = String(req.body?.userId || tokenUserId || "").trim();
    const postId = String(req.body?.postId || "").trim();
    const adminBypass = await isAdminRequest(req);

    if (!postId || !mongoose.Types.ObjectId.isValid(postId)) {
      return res.json({
        success: false,
        message: "Invalid Post ID",
      });
    }

    const existingPost = await postModel.findById(postId);
    if (!existingPost) {
      return res.json({
        success: false,
        message: "Post ရှာမတွေ့ပါ",
      });
    }

    if (
      !adminBypass &&
      existingPost.userId &&
      requesterId &&
      String(existingPost.userId) !== requesterId
    ) {
      return res.json({
        success: false,
        message: "မိမိ Post ကိုသာ ဖျက်ပိုင်ခွင့် ရှိပါသည်",
      });
    }

    if (
      existingPost.mediaFileId &&
      mongoose.Types.ObjectId.isValid(existingPost.mediaFileId)
    ) {
      try {
        const bucket = getGridFSBucket();
        await bucket.delete(
          new mongoose.Types.ObjectId(existingPost.mediaFileId)
        );
      } catch (gridErr) {
        console.warn("GridFS media delete warning:", gridErr?.message);
      }
    }

    await postModel.findByIdAndDelete(postId);
    return res.json({ success: true, message: "Post ဖျက်ပြီးပါပြီ" });
  } catch (error) {
    console.error("deletePost error:", error);
    return res.json({
      success: false,
      message: `Post ဖျက်ရာတွင် အမှားရှိပါသည်: ${error.message}`,
    });
  }
};

export {
  listPosts,
  getPostMedia,
  createPost,
  uploadPostChunk,
  completePostChunkUpload,
  deletePost,
};