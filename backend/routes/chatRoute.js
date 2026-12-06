import express from "express";
import multer from "multer";
import {
  getUsersAndFriends,
  sendFriendRequest,
  acceptFriendRequest,
  sendMessage,
  getMessageImage,
  getMessages,
  getFriendProfile,
  sendCallSignal,
  getCallSignals,
} from "../controllers/chatController.js";

const chatRouter = express.Router();

// Photo ကို disk ပေါ် မသိမ်းဘဲ RAM (req.file.buffer) ထဲ ယူရန် memoryStorage သုံးသည်
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max per chat image
});

chatRouter.get("/users", getUsersAndFriends);
chatRouter.post("/add-friend", sendFriendRequest);
chatRouter.post("/accept-friend", acceptFriendRequest);
chatRouter.post("/send", upload.single("image"), sendMessage);
chatRouter.get("/image/:messageId", getMessageImage);
chatRouter.post("/messages", getMessages);
chatRouter.post("/friend-profile", getFriendProfile);
chatRouter.post("/call/signal", sendCallSignal);
chatRouter.get("/call/poll", getCallSignals);
chatRouter.post("/call/poll", getCallSignals);

export default chatRouter;