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
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    attendanceDevices: {
      type: [String],
      default: [],
      select: false,
    },
    documents: {
      type: [
        {
          name: { type: String, trim: true, maxlength: 180, required: true },
          mimeType: {
            type: String,
            enum: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
            required: true,
          },
          size: { type: Number, min: 1, required: true },
          publicId: { type: String, required: true },
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
      select: false,
    },
    certificates: {
      type: [
        {
          title: { type: String, trim: true, maxlength: 160, required: true },
          issuer: { type: String, trim: true, maxlength: 120, required: true },
          description: { type: String, trim: true, maxlength: 500, default: "" },
          issuedAt: { type: Date, required: true },
          fileUrl: { type: String, trim: true, maxlength: 2048, default: "" },
          awardedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
          },
        },
      ],
      default: [],
      select: false,
    },
    bankAccount: {
      type: {
        accountHolder: { type: String, trim: true, maxlength: 120, default: "" },
        bankName: { type: String, trim: true, maxlength: 120, default: "" },
        accountNumber: { type: String, trim: true, maxlength: 34, default: "" },
        accountType: {
          type: String,
          enum: ["checking", "savings", "current", "other", ""],
          default: "",
        },
        routingNumber: { type: String, trim: true, maxlength: 40, default: "" },
        branch: { type: String, trim: true, maxlength: 120, default: "" },
      },
      default: () => ({}),
      select: false,
    },
  },
  { timestamps: true, versionKey: false, collection: "employees" }
);

EmployeeSchema.index({ employeeCode: 1 }, { unique: true });
EmployeeSchema.index({ email: 1 }, { unique: true });
EmployeeSchema.index({ organizationId: 1, employeeCode: 1 }, { unique: true });
EmployeeSchema.index({ organizationId: 1, email: 1 }, { unique: true });
EmployeeSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { userId: { $type: "objectId" } } }
);

export default mongoose.models.Employee ||
  mongoose.model("Employee", EmployeeSchema);
