import mongoose from "mongoose";

const TelehealthDoctorSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true },
    accessId: { type: String, trim: true, unique: true, sparse: true, index: true },
    name: { type: String, required: true, trim: true },
    specialty: { type: String, required: true, trim: true },
    department: { type: String, trim: true, default: "" },
    clinicName: { type: String, trim: true, default: "" },
    subSpecialties: [{ type: String, trim: true }],
    languages: [{ type: String, trim: true }],
    feeTier: { type: String, enum: ["standard", "premium", "low"], default: "standard" },
    licenseId: { type: String, required: true, trim: true },
    verified: { type: Boolean, default: false },
    availableSlots: [{ type: Date }],
    active: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "telehealth_doctors" }
);

TelehealthDoctorSchema.index({ tenantId: 1, specialty: 1, active: 1 });

export default mongoose.models.TelehealthDoctor ||
  mongoose.model("TelehealthDoctor", TelehealthDoctorSchema);
