import mongoose from "mongoose";

const FinanceBudgetSchema = new mongoose.Schema(
  {
    country: { type: String, enum: ["NP", "IN"], required: true },
    currency: { type: String, enum: ["NPR", "INR"], required: true },
    period: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    department: { type: String, required: true, trim: true, maxlength: 100 },
    project: { type: String, trim: true, maxlength: 120, default: "" },
    costType: { type: String, enum: ["opex", "capex"], default: "opex" },
    amount: { type: Number, required: true, min: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false, collection: "finance_budgets" }
);

FinanceBudgetSchema.index(
  { country: 1, period: 1, department: 1, project: 1, costType: 1 },
  { unique: true }
);

export default mongoose.models.FinanceBudget ||
  mongoose.model("FinanceBudget", FinanceBudgetSchema);
