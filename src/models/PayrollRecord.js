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
    status: {
      type: String,
      enum: ["draft", "paid"],
      default: "draft",
      required: true,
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
