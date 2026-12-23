import mongoose from "mongoose";

const TelehealthPrescriptionSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true },
    consultationId: { type: mongoose.Schema.Types.ObjectId, ref: "TelehealthConsultation", required: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "TelehealthPatient", required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "TelehealthDoctor", required: true },
    medications: [{
      name: { type: String, required: true },
      dose: { type: String, default: "" },
      frequency: { type: String, default: "" },
      duration: { type: String, default: "" },
      rxNormCode: { type: String, default: "" },
    }],
    status: { type: String, enum: ["DRAFT", "VALIDATION_FAILED", "SIGNED", "DISPATCHED"], default: "DRAFT" },
    safetyChecks: { type: mongoose.Schema.Types.Mixed, default: {} },
    signedByLicenseId: { type: String, default: "" },
    signature: { type: String, default: "" },
    signedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "telehealth_prescriptions" }
);

TelehealthPrescriptionSchema.pre("save", function () {
  if (this.status === "SIGNED" && (!this.signedByLicenseId || !this.signature)) {
    throw new Error("A signed prescription requires a practitioner license and signature.");
  }
});

export default mongoose.models.TelehealthPrescription ||
  mongoose.model("TelehealthPrescription", TelehealthPrescriptionSchema);
