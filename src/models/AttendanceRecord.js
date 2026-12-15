import mongoose from "mongoose";

const AttendanceRecordSchema = new mongoose.Schema(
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
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    status: {
      type: String,
      enum: ["present", "absent", "leave", "half-day", "remote"],
      required: true,
    },
    checkIn: {
      type: String,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
      default: "",
    },
    checkOut: {
      type: String,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
      default: "",
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    source: {
      type: String,
      enum: ["manual", "qr"],
      default: "manual",
    },
    lastQrEventAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false, collection: "attendance_records" }
);

AttendanceRecordSchema.index({ employeeId: 1, date: 1 }, { unique: true });
AttendanceRecordSchema.index(
  { organizationId: 1, employeeId: 1, date: 1 },
  { unique: true }
);
AttendanceRecordSchema.index({ organizationId: 1, date: -1, createdAt: -1 });

export default mongoose.models.AttendanceRecord ||
  mongoose.model("AttendanceRecord", AttendanceRecordSchema);
