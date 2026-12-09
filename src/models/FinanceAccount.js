import mongoose from "mongoose";

const FinanceAccountSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, maxlength: 30 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    country: { type: String, enum: ["NP", "IN"], required: true },
    currency: { type: String, enum: ["NPR", "INR"], required: true },
    category: {
      type: String,
      enum: ["asset", "liability", "equity", "revenue", "expense"],
      required: true,
    },
    kind: {
      type: String,
      enum: ["ledger", "bank", "cash", "gateway"],
      default: "ledger",
      required: true,
    },
    institution: { type: String, trim: true, maxlength: 100, default: "" },
    accountNumberMasked: { type: String, trim: true, maxlength: 40, default: "" },
    openingBalance: { type: Number, min: -1_000_000_000_000, default: 0 },
    active: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false, collection: "finance_accounts" }
);

FinanceAccountSchema.index({ country: 1, code: 1 }, { unique: true });

export default mongoose.models.FinanceAccount ||
  mongoose.model("FinanceAccount", FinanceAccountSchema);
