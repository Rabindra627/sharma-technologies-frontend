import mongoose from "mongoose";

const TelehealthTriageSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "TelehealthPatient", default: null },
    symptoms: [{ type: String, trim: true }],
    onset: { type: String, default: "" },
    duration: { type: String, default: "" },
    severity: { type: Number, min: 0, max: 10, default: 0 },
    freeText: { type: String, default: "" },
    redFlags: [{ type: String }],
    urgency: { type: String, enum: ["emergency", "urgent", "routine"], default: "routine" },
    urgencyScore: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "telehealth_triage" }
);

export default mongoose.models.TelehealthTriage ||
  mongoose.model("TelehealthTriage", TelehealthTriageSchema);
