import mongoose from "mongoose";

const AttendanceQrSessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false, collection: "attendance_qr_sessions" }
);

AttendanceQrSessionSchema.index({ organizationId: 1, expiresAt: 1 });

export default mongoose.models.AttendanceQrSession ||
  mongoose.model("AttendanceQrSession", AttendanceQrSessionSchema);
