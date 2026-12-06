import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    senderId: { type: String, required: true, index: true },
    senderName: { type: String, required: true, trim: true },
    receiverId: { type: String, required: true, index: true },
    text: { type: String, default: "" },
    image: {
      data: Buffer,
      contentType: String,
    },
  },
  { timestamps: true }
);

messageSchema.index({ senderId: 1, receiverId: 1, createdAt: 1 });
messageSchema.index({ receiverId: 1, senderId: 1, createdAt: 1 });

const messageModel =
  mongoose.models.message || mongoose.model("message", messageSchema);

export default messageModel;