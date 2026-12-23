import mongoose from "mongoose";

const TelehealthTenantSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, trim: true, lowercase: true, unique: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ["clinic", "hospital", "practice"], default: "clinic" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "telehealth_tenants" }
);

export default mongoose.models.TelehealthTenant ||
  mongoose.model("TelehealthTenant", TelehealthTenantSchema);
