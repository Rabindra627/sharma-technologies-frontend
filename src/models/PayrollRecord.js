import mongoose from "mongoose";

const PayrollRecordSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    payPeriod: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },
    grossAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    deductions: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    netAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      enum: ["USD", "EUR", "GBP", "NPR"],
      default: "USD",
      required: true,
    },
    source: {
      type: String,
      enum: ["manual", "attendance"],
      default: "manual",
      required: true,
    },
    attendanceSummary: {
      monthlyBaseSalary: { type: Number, min: 0, default: null },
      scheduledDays: { type: Number, min: 0, default: null },
      payableDays: { type: Number, min: 0, default: null },
      calculatedThrough: {
        type: String,
        match: /^\d{4}-\d{2}-\d{2}$/,
        default: null,
      },
    },
    status: {
      type: String,
      enum: ["draft", "pending-review", "needs-correction", "approved", "paid"],
      default: "draft",
      required: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false, collection: "payroll_records" }
);

PayrollRecordSchema.index({ employeeId: 1, payPeriod: 1 }, { unique: true });
PayrollRecordSchema.index(
  { organizationId: 1, employeeId: 1, payPeriod: 1 },
  { unique: true }
);

export default mongoose.models.PayrollRecord ||
  mongoose.model("PayrollRecord", PayrollRecordSchema);
