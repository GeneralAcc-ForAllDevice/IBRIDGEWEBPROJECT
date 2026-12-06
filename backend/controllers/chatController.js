import messageModel from "../models/messageModel.js";
import userModel from "../models/userModel.js";
import foodModel from "../models/foodModel.js";
import jwt from "jsonwebtoken";

const getUserId = (reqOrToken) => {
  try {
    const rawToken =
      typeof reqOrToken === "string"
        ? reqOrToken
        : reqOrToken?.headers?.token ||
          reqOrToken?.headers?.authorization?.replace(/^Bearer\s+/i, "");

    if (!rawToken || !process.env.JWT_SECRET) return null;
    const decoded = jwt.verify(String(rawToken).trim(), process.env.JWT_SECRET);
    const uid = decoded?.id || decoded?._id || decoded?.userId;
    return uid ? String(uid).trim() : null;
  } catch (error) {
    return null;
  }
};

// Video Call Signals များကို ယာယီသိမ်းထားရန် Memory Queue
const callSignals = {};
const SIGNAL_TTL_MS = 45000;

const pushSignalForUser = (targetId, payload) => {
  const key = String(targetId || "").trim();
  if (!key) return;
  if (!callSignals[key]) {
    callSignals[key] = [];
  }
  // သက်တမ်းလွန် signal ဟောင်းများကို ရှင်းလင်းသည်
  callSignals[key] = callSignals[key].filter(
    (s) => Date.now() - Number(s.timestamp || 0) < SIGNAL_TTL_MS
  );
  callSignals[key].push(payload);
};

// 1. User စာရင်း၊ Online Status၊ Friends၊ Requests နှင့် နောက်ဆုံးစာ ID ယူခြင်း
const getUsersAndFriends = async (req, res) => {
  try {
    const myId = getUserId(req);
    if (!myId) return res.json({ success: false, message: "Login အရင်ဝင်ပါ" });

    const me = await userModel.findByIdAndUpdate(
      myId,
      { lastActive: new Date() },
      { new: true }
    );

    if (!me) {
      return res.json({ success: false, message: "User ရှာမတွေ့ပါ" });
    }

    const allUsers = await userModel
      .find({ _id: { $ne: myId } })
      .select(
        "name email avatar phone address bio lastActive friends friendRequests"
      );

    const latestMsg = await messageModel
      .findOne({ receiverId: myId })
      .sort({ createdAt: -1 })
      .select("_id");

    return res.json({
      success: true,
      myId,
      myFriends: me.friends || [],
      myRequests: me.friendRequests || [],
      allUsers,
      latestMsgId: latestMsg ? latestMsg._id.toString() : null,
    });
  } catch (error) {
    console.log(error);
    return res.json({
      success: false,
      message: "Data ယူရာတွင် အမှားရှိနေပါသည်",
    });
  }
};

// 2. Add Friend
const sendFriendRequest = async (req, res) => {
  try {
    const myId = getUserId(req);
    if (!myId) return res.json({ success: false, message: "Login အရင်ဝင်ပါ" });

    const targetUserId = String(req.body?.targetUserId || "").trim();
    if (!targetUserId) {
      return res.json({ success: false, message: "Target User မရှိပါ" });
    }

    const targetUser = await userModel.findById(targetUserId);
    if (!targetUser) {
      return res.json({ success: false, message: "User ရှာမတွေ့ပါ" });
    }

    if (
      !targetUser.friendRequests.map(String).includes(myId) &&
      !targetUser.friends.map(String).includes(myId)
    ) {
      targetUser.friendRequests.push(myId);
      await targetUser.save();
    }

    return res.json({ success: true, message: "Friend Request ပို့ပြီးပါပြီ" });
  } catch (error) {
    console.log(error);
    return res.json({
      success: false,
      message: "Add Friend လုပ်ရာတွင် အမှားရှိနေပါသည်",
    });
  }
};

// 3. Accept Friend Request
const acceptFriendRequest = async (req, res) => {
  try {
    const myId = getUserId(req);
    if (!myId) return res.json({ success: false, message: "Login အရင်ဝင်ပါ" });

    const requesterId = String(req.body?.requesterId || "").trim();
    if (!requesterId) {
      return res.json({ success: false, message: "Requester မရှိပါ" });
    }

    const me = await userModel.findById(myId);
    const requester = await userModel.findById(requesterId);

    if (!me || !requester) {
      return res.json({ success: false, message: "User ရှာမတွေ့ပါ" });
    }

    me.friendRequests = me.friendRequests.filter(
      (id) => String(id) !== requesterId
    );
    if (!me.friends.map(String).includes(requesterId)) me.friends.push(requesterId);
    if (!requester.friends.map(String).includes(myId)) requester.friends.push(myId);

    await me.save();
    await requester.save();

    return res.json({
      success: true,
      message: "သူငယ်ချင်းအဖြစ် လက်ခံပြီးပါပြီ",
    });
  } catch (error) {
    console.log(error);
    return res.json({
      success: false,
      message: "လက်ခံရာတွင် အမှားရှိနေပါသည်",
    });
  }
};

// 4. စာနှင့် ပုံ ကို MongoDB ထဲ တိုက်ရိုက်သိမ်းခြင်း
const sendMessage = async (req, res) => {
  try {
    const senderId = getUserId(req);
    if (!senderId) return res.json({ success: false, message: "Login အရင်ဝင်ပါ" });

    const sender = await userModel.findById(senderId);
    const receiverId = String(req.body?.receiverId || "").trim();
    const cleanText =
      typeof req.body?.text === "string" ? req.body.text.trim() : "";

    if (!receiverId) {
      return res.json({ success: false, message: "စာပို့မည့်သူ ရွေးချယ်ပါ" });
    }

    if (!cleanText && !req.file) {
      return res.json({ success: false, message: "စာ သို့မဟုတ် ပုံ ထည့်ပါ" });
    }

    const imageDoc = req.file
      ? {
          data: req.file.buffer,
          contentType: req.file.mimetype || "image/jpeg",
        }
      : undefined;

    const newMessage = new messageModel({
      senderId,
      senderName: sender ? sender.name : "User",
      receiverId,
      text: cleanText,
      ...(imageDoc ? { image: imageDoc } : {}),
    });

    await newMessage.save();

    const safeMsg = {
      _id: newMessage._id,
      senderId: newMessage.senderId,
      senderName: newMessage.senderName,
      receiverId: newMessage.receiverId,
      text: newMessage.text,
      hasImage: Boolean(newMessage.image?.data),
      createdAt: newMessage.createdAt,
      updatedAt: newMessage.updatedAt,
    };

    return res.json({ success: true, data: safeMsg });
  } catch (error) {
    console.log(error);
    return res.json({
      success: false,
      message: "စာပို့ရာတွင် အမှားရှိနေပါသည်",
    });
  }
};

// 5. MongoDB ထဲ သိမ်းထားသော Chat Image ကို ပြန်ပို့ခြင်း
const getMessageImage = async (req, res) => {
  try {
    const msg = await messageModel
      .findById(req.params.messageId)
      .select("image");
    if (!msg?.image?.data) {
      return res.status(404).send("Image not found");
    }
    res.setHeader("Content-Type", msg.image.contentType || "image/jpeg");
    return res.send(msg.image.data);
  } catch (error) {
    return res.status(400).send("Invalid image ID");
  }
};

// 6. နှစ်ယောက်ကြား ပြောထားသော စာများ ပြန်ယူခြင်း
const getMessages = async (req, res) => {
  try {
    const myId = getUserId(req);
    if (!myId) return res.json({ success: false, message: "Login အရင်ဝင်ပါ" });

    const otherUserId = String(req.body?.otherUserId || "").trim();
    if (!otherUserId) {
      return res.json({ success: false, message: "Other User မရှိပါ" });
    }

    await userModel.findByIdAndUpdate(myId, { lastActive: new Date() });

    const rawMessages = await messageModel
      .find({
        $or: [
          { senderId: myId, receiverId: otherUserId },
          { senderId: otherUserId, receiverId: myId },
        ],
      })
      .sort({ createdAt: 1 });

    const formatted = rawMessages.map((m) => ({
      _id: m._id,
      senderId: m.senderId,
      senderName: m.senderName,
      receiverId: m.receiverId,
      text: m.text,
      hasImage: Boolean(m.image?.data),
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    }));

    return res.json({ success: true, data: formatted });
  } catch (error) {
    console.log(error);
    return res.json({
      success: false,
      message: "စာများယူရာတွင် အမှားရှိနေပါသည်",
    });
  }
};

// 7. Friend Account Profile ကြည့်ခြင်း
const getFriendProfile = async (req, res) => {
  try {
    const friendId = String(req.body?.friendId || "").trim();
    const friend = await userModel
      .findById(friendId)
      .select("name email avatar phone address bio lastActive");

    if (!friend) {
      return res.json({ success: false, message: "User Profile ရှာမတွေ့ပါ" });
    }

    let items = [];
    try {
      items = await foodModel.find({ userId: friendId });
    } catch (e) {
      items = [];
    }

    return res.json({ success: true, profile: friend, items });
  } catch (error) {
    console.log(error);
    return res.json({
      success: false,
      message: "Profile ကြည့်ရာတွင် အမှားရှိနေပါသည်",
    });
  }
};

// 8. Video Call Signaling
const sendCallSignal = async (req, res) => {
  try {
    const myId = getUserId(req);
    if (!myId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const me = await userModel.findById(myId).select("name avatar");
    const targetId = String(
      req.body?.toUserId || req.body?.targetUserId || ""
    ).trim();
    const type = String(req.body?.type || "").trim();
    const data = req.body?.data ?? req.body?.signal ?? null;

    if (!targetId || !type) {
      return res.json({ success: false, message: "Invalid signal" });
    }

    pushSignalForUser(targetId, {
      fromUserId: myId,
      toUserId: targetId,
      fromName: me?.name || "User",
      fromAvatar: me?.avatar || "",
      type,
      data,
      timestamp: Date.now(),
    });

    return res.json({ success: true });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Signal ပို့ရာတွင် အမှားရှိပါသည်" });
  }
};

// 9. မိမိဆီ ဝင်လာသော Video Call Signals များကို စစ်ဆေးယူခြင်း
const getCallSignals = async (req, res) => {
  try {
    const myId = getUserId(req);
    if (!myId) return res.json({ success: false, signals: [] });

    const queued = Array.isArray(callSignals[myId]) ? callSignals[myId] : [];
    callSignals[myId] = [];

    const freshSignals = queued.filter(
      (s) => Date.now() - Number(s?.timestamp || 0) < SIGNAL_TTL_MS
    );

    return res.json({ success: true, signals: freshSignals });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, signals: [] });
  }
};

export {
  getUsersAndFriends,
  sendFriendRequest,
  acceptFriendRequest,
  sendMessage,
  getMessageImage,
  getMessages,
  getFriendProfile,
  sendCallSignal,
  getCallSignals,
};