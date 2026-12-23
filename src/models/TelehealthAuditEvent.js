import mongoose from "mongoose";

const TelehealthAuditEventSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true },
    actorId: { type: String, default: "system" },
    action: { type: String, required: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String, default: "" },
    outcome: { type: String, enum: ["success", "blocked", "failed"], default: "success" },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, collection: "telehealth_audit_events" }
);

export default mongoose.models.TelehealthAuditEvent ||
  mongoose.model("TelehealthAuditEvent", TelehealthAuditEventSchema);
