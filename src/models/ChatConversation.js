import mongoose from "mongoose";

const ChatMessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["visitor", "assistant", "support"],
      required: true,
    },
    content: { type: String, required: true, trim: true, maxlength: 50_000 },
    senderName: { type: String, trim: true, maxlength: 100, default: "" },
    senderAvatarUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: "",
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ChatConversationSchema = new mongoose.Schema(
  {
    sessionHash: { type: String, required: true, unique: true },
    visitorName: { type: String, required: true, trim: true, maxlength: 100 },
    visitorEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    status: {
      type: String,
      enum: ["open", "in_progress", "answered", "closed"],
      default: "open",
      index: true,
    },
    supportTypingAt: { type: Date, default: null },
    messages: { type: [ChatMessageSchema], default: [] },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

ChatConversationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
ChatConversationSchema.index({ status: 1, updatedAt: -1 });

export default mongoose.models.ChatConversation ||
  mongoose.model("ChatConversation", ChatConversationSchema);
