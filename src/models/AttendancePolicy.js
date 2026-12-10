import mongoose from "mongoose";

const AttendancePolicySchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    locationRequired: {
      type: Boolean,
      default: false,
    },
    officeLatitude: {
      type: Number,
      min: -90,
      max: 90,
      default: null,
    },
    officeLongitude: {
      type: Number,
      min: -180,
      max: 180,
      default: null,
    },
    radiusMeters: {
      type: Number,
      min: 1,
      max: 100000,
      default: 100,
    },
    ipRestrictionEnabled: {
      type: Boolean,
      default: false,
    },
    allowedIpRanges: {
      type: [String],
      default: [],
    },
    requireKnownDevice: {
      type: Boolean,
      default: true,
    },
    qrLifetimeSeconds: {
      type: Number,
      min: 10,
      max: 300,
      default: 30,
    },
    timeZone: {
      type: String,
      default: "UTC",
      maxlength: 80,
    },
  },
  { timestamps: true, versionKey: false, collection: "attendance_policies" }
);

AttendancePolicySchema.index({ organizationId: 1 }, { unique: true });

export default mongoose.models.AttendancePolicy ||
  mongoose.model("AttendancePolicy", AttendancePolicySchema);
