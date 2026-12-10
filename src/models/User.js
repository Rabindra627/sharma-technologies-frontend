import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { SYSTEM_ROLES } from "@/lib/systemRoles";

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true, // enforce unique emails
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    organization: {
      type: String,
      trim: true,
      maxlength: 160,
      default: "",
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
    },
    location: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    latitude: {
      type: Number,
      min: -90,
      max: 90,
      default: null,
    },
    longitude: {
      type: Number,
      min: -180,
      max: 180,
      default: null,
    },
    locationAccuracy: {
      type: Number,
      min: 0,
      default: null,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 50_000,
      default: "",
    },
    preferences: {
      notifications: {
        securityAlerts: { type: Boolean, default: true },
        pipelineUpdates: { type: Boolean, default: true },
        weeklyDigest: { type: Boolean, default: true },
      },
    },
    password: {
      type: String,
      required: true,
      minlength: 6, // enforce strong password length
    },
    avatarUrl: {
      type: String,
      required: false,
    },
    mfaEnabled: {
      type: Boolean,
      default: false,
    },
    mfaSecretEncrypted: {
      type: String,
      select: false,
    },
    mfaPendingSecretEncrypted: {
      type: String,
      select: false,
    },
    mfaPendingExpiresAt: {
      type: Date,
      select: false,
    },
    mfaLoginAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    mfaLoginLockedUntil: {
      type: Date,
      select: false,
    },
    role: {
      type: String,
      enum: SYSTEM_ROLES,
      default: "USER", // default role
    },
    roleIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Role" }],
      default: [],
    },
    accountTypeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AccountType",
      default: null,
    },
    active: {
      type: Boolean,
      default: true, // active by default
    },
  },
  {
    timestamps: true,
  }
);

// Hash password before saving
UserSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
});


// Compare password method
UserSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export default mongoose.models.User ||
  mongoose.model("User", UserSchema, "users");
