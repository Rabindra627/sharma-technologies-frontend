import mongoose from "mongoose";

const FinanceBankTransactionSchema = new mongoose.Schema(
  {
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FinanceAccount",
      required: true,
    },
    country: { type: String, enum: ["NP", "IN"], required: true },
    currency: { type: String, enum: ["NPR", "INR"], required: true },
    direction: { type: String, enum: ["inflow", "outflow"], required: true },
    amount: { type: Number, required: true, min: 0 },
    transactionDate: { type: Date, required: true },
    description: { type: String, required: true, trim: true, maxlength: 300 },
    reference: { type: String, trim: true, maxlength: 120, default: "" },
    source: { type: String, enum: ["manual", "import", "esewa", "gpay"], default: "manual" },
    invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: "FinanceInvoice", default: null },
    status: { type: String, enum: ["unreconciled", "reconciled"], default: "unreconciled" },
    reconciledAt: { type: Date, default: null },
    reconciledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false, collection: "finance_bank_transactions" }
);

FinanceBankTransactionSchema.index({ country: 1, transactionDate: -1, status: 1 });
FinanceBankTransactionSchema.index(
  { source: 1, reference: 1 },
  { unique: true, partialFilterExpression: { source: "esewa" } }
);

export default mongoose.models.FinanceBankTransaction ||
  mongoose.model("FinanceBankTransaction", FinanceBankTransactionSchema);
