import mongoose from "mongoose";

const AttendanceEventSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    attendanceRecordId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AttendanceRecord",
      default: null,
    },
    qrSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AttendanceQrSession",
      default: null,
    },
    type: {
      type: String,
      enum: ["check-in", "check-out"],
      required: true,
    },
    outcome: {
      type: String,
      enum: ["accepted", "denied"],
      required: true,
    },
    reason: {
      type: String,
      maxlength: 160,
      default: "",
    },
    occurredAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    ipHash: {
      type: String,
      maxlength: 64,
      default: "",
    },
    deviceHash: {
      type: String,
      maxlength: 64,
      default: "",
    },
    location: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      accuracyMeters: { type: Number, default: null },
    },
  },
  { timestamps: true, versionKey: false, collection: "attendance_events" }
);

AttendanceEventSchema.index(
  { qrSessionId: 1, employeeId: 1 },
  {
    unique: true,
    partialFilterExpression: { outcome: "accepted" },
  }
);
AttendanceEventSchema.index({ employeeId: 1, occurredAt: -1 });

export default mongoose.models.AttendanceEvent ||
  mongoose.model("AttendanceEvent", AttendanceEventSchema);
