import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    senderId: { type: String, required: true },
    senderName: { type: String, required: true },
    receiverId: { type: String, required: true },
    text: { type: String, default: "" },
    image: {
      data: Buffer,
      contentType: String,
    },
  },
  { timestamps: true }
);

const messageModel =
  mongoose.models.message || mongoose.model("message", messageSchema);

export default messageModel;