import mongoose from "mongoose";

const FinanceAuditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    actorName: { type: String, required: true, trim: true, maxlength: 120 },
    action: { type: String, required: true, trim: true, maxlength: 80 },
    entityType: { type: String, required: true, trim: true, maxlength: 80 },
    entityId: { type: String, required: true, trim: true, maxlength: 80 },
    country: { type: String, enum: ["NP", "IN"], required: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, versionKey: false, collection: "finance_audit_logs" }
);

FinanceAuditLogSchema.index({ country: 1, createdAt: -1 });

export default mongoose.models.FinanceAuditLog ||
  mongoose.model("FinanceAuditLog", FinanceAuditLogSchema);
