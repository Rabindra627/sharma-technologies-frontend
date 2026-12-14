import mongoose from "mongoose";

const EmployeeCompensationSchema = new mongoose.Schema(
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
    monthlySalary: {
      type: Number,
      required: true,
      min: 0,
      max: 1_000_000_000,
    },
    currency: {
      type: String,
      enum: ["USD", "EUR", "GBP", "NPR"],
      default: "USD",
      required: true,
    },
    effectiveFrom: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true, versionKey: false, collection: "employee_compensations" }
);

EmployeeCompensationSchema.index(
  { organizationId: 1, employeeId: 1, effectiveFrom: 1 },
  { unique: true }
);

export default mongoose.models.EmployeeCompensation ||
  mongoose.model("EmployeeCompensation", EmployeeCompensationSchema);
