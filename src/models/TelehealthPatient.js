import mongoose from "mongoose";

const TelehealthPatientSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true },
    externalUserId: { type: String, default: "" },
    name: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, default: null },
    sex: { type: String, default: "" },
    phone: { type: String, default: "" },
    allergies: [{ type: String, trim: true }],
    activeMedications: [{ type: String, trim: true }],
  },
  { timestamps: true, collection: "telehealth_patients" }
);

TelehealthPatientSchema.index({ tenantId: 1, externalUserId: 1 });

export default mongoose.models.TelehealthPatient ||
  mongoose.model("TelehealthPatient", TelehealthPatientSchema);
