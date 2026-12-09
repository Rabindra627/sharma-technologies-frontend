import mongoose from "mongoose";

const FinanceComplianceTaskSchema = new mongoose.Schema(
  {
    country: { type: String, enum: ["NP", "IN"], required: true },
    category: {
      type: String,
      enum: ["VAT", "GST", "TDS", "income-tax", "payroll", "audit", "reconciliation", "other"],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    dueDate: { type: Date, required: true },
    amount: { type: Number, min: 0, default: null },
    currency: { type: String, enum: ["NPR", "INR"], default: null },
    status: { type: String, enum: ["pending", "filed", "paid"], default: "pending" },
    reference: { type: String, trim: true, maxlength: 120, default: "" },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false, collection: "finance_compliance_tasks" }
);

FinanceComplianceTaskSchema.index({ country: 1, dueDate: 1, status: 1 });

export default mongoose.models.FinanceComplianceTask ||
  mongoose.model("FinanceComplianceTask", FinanceComplianceTaskSchema);
