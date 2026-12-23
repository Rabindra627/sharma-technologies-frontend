import mongoose from "mongoose";

const TelehealthConsultationSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "TelehealthPatient", required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "TelehealthDoctor", required: true },
    triageId: { type: mongoose.Schema.Types.ObjectId, ref: "TelehealthTriage", default: null },
    scheduledAt: { type: Date, required: true },
    status: { type: String, enum: ["scheduled", "in_progress", "completed", "cancelled"], default: "scheduled" },
    soapNote: {
      subjective: { type: String, default: "" },
      objective: { type: String, default: "" },
      assessment: { type: String, default: "" },
      plan: { type: String, default: "" },
    },
    clinicalBrief: { type: String, default: "" },
  },
  { timestamps: true, collection: "telehealth_consultations" }
);

export default mongoose.models.TelehealthConsultation ||
  mongoose.model("TelehealthConsultation", TelehealthConsultationSchema);
