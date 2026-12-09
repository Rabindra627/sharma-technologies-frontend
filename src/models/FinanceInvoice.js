import mongoose from "mongoose";

const InvoicePaymentSchema = new mongoose.Schema(
  {
    transactionUuid: { type: String, required: true },
    provider: { type: String, enum: ["manual", "esewa", "gpay"], required: true },
    status: { type: String, enum: ["pending", "complete", "failed"], required: true },
    amount: { type: Number, required: true, min: 0 },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FinanceAccount",
      default: null,
    },
    providerRef: { type: String, trim: true, maxlength: 120, default: "" },
    createdAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { _id: false }
);

const FinanceInvoiceSchema = new mongoose.Schema(
  {
    documentType: {
      type: String,
      enum: ["invoice", "bill", "credit-note"],
      required: true,
    },
    direction: { type: String, enum: ["receivable", "payable"], required: true },
    number: { type: String, required: true, trim: true, maxlength: 60 },
    country: { type: String, enum: ["NP", "IN"], required: true },
    currency: { type: String, enum: ["NPR", "INR"], required: true },
    counterpartyName: { type: String, required: true, trim: true, maxlength: 160 },
    counterpartyEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
    taxRegistrationNumber: { type: String, trim: true, maxlength: 80, default: "" },
    taxType: { type: String, enum: ["VAT", "GST", "TDS", "none"], default: "none" },
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    subtotal: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    withholdingAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["draft", "pending", "approved", "paid", "void"],
      default: "pending",
    },
    purchaseOrderReference: { type: String, trim: true, maxlength: 100, default: "" },
    department: { type: String, trim: true, maxlength: 100, default: "" },
    project: { type: String, trim: true, maxlength: 120, default: "" },
    payments: { type: [InvoicePaymentSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false, collection: "finance_invoices" }
);

FinanceInvoiceSchema.index({ country: 1, direction: 1, status: 1, dueDate: 1 });
FinanceInvoiceSchema.index({ country: 1, number: 1 }, { unique: true });
FinanceInvoiceSchema.index({ "payments.transactionUuid": 1 }, { unique: true, sparse: true });

export default mongoose.models.FinanceInvoice ||
  mongoose.model("FinanceInvoice", FinanceInvoiceSchema);
