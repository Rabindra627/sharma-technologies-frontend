import mongoose from "mongoose";

const EmployeeLeaveRequestSchema = new mongoose.Schema(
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
    startDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    endDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled"],
      default: "pending",
      required: true,
    },
    reviewedAt: { type: Date, default: null },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewNote: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { timestamps: true, versionKey: false, collection: "employee_leave_requests" }
);

EmployeeLeaveRequestSchema.index({ employeeId: 1, startDate: -1 });
EmployeeLeaveRequestSchema.index({ organizationId: 1, status: 1, startDate: 1 });

export default mongoose.models.EmployeeLeaveRequest ||
  mongoose.model("EmployeeLeaveRequest", EmployeeLeaveRequestSchema);
