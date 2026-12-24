import mongoose from "mongoose";

const TelehealthMessageSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true },
    consultationId: { type: mongoose.Schema.Types.ObjectId, ref: "TelehealthConsultation", default: null },
    senderRole: { type: String, enum: ["patient", "doctor", "system"], required: true },
    senderId: { type: String, default: "" },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
  },
  { timestamps: true, collection: "telehealth_messages" }
);

export default mongoose.models.TelehealthMessage ||
  mongoose.model("TelehealthMessage", TelehealthMessageSchema);
