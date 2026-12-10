import mongoose from "mongoose";

const EmployeeSchema = new mongoose.Schema(
  {
    employeeCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: "",
    },
    department: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    jobTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    hireDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "on-leave", "inactive"],
      default: "active",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    attendanceDevices: {
      type: [String],
      default: [],
      select: false,
    },
  },
  { timestamps: true, versionKey: false, collection: "employees" }
);

EmployeeSchema.index({ employeeCode: 1 }, { unique: true });
EmployeeSchema.index({ email: 1 }, { unique: true });
EmployeeSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { userId: { $type: "objectId" } } }
);

export default mongoose.models.Employee ||
  mongoose.model("Employee", EmployeeSchema);
