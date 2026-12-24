import mongoose from "mongoose";

const TelehealthPatientSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true },
    externalUserId: { type: String, default: "" },
    accessId: { type: String, trim: true, unique: true, sparse: true, index: true },
    name: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, default: null },
    sex: { type: String, default: "" },
    phone: { type: String, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    bio: { type: String, trim: true, maxlength: 1200, default: "" },
    allergies: [{ type: String, trim: true }],
    activeMedications: [{ type: String, trim: true }],
    departmentPreference: { type: String, default: "" },
  },
  { timestamps: true, collection: "telehealth_patients" }
);

TelehealthPatientSchema.index({ tenantId: 1, externalUserId: 1 });

export default mongoose.models.TelehealthPatient ||
  mongoose.model("TelehealthPatient", TelehealthPatientSchema);
