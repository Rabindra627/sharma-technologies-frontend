import mongoose from "mongoose";

const ChatbotReferenceSchema = new mongoose.Schema(
  {
    key: { type: String, trim: true, unique: true, sparse: true },
    question: { type: String, required: true, trim: true, maxlength: 200 },
    keywords: {
      type: [{ type: String, trim: true, maxlength: 80 }],
      required: true,
      validate: (keywords) => keywords.length > 0 && keywords.length <= 20,
    },
    answer: { type: String, required: true, trim: true, maxlength: 50_000 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export default mongoose.models.ChatbotReference ||
  mongoose.model("ChatbotReference", ChatbotReferenceSchema);
