import mongoose from "mongoose";

const SystemSettingsSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: "global",
    },
    siteName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: "Sharma Technologies",
    },
    profileBannerUrl: {
      type: String,
      trim: true,
      default: "",
    },
    language: {
      type: String,
      enum: ["en", "ne", "hi"],
      default: "en",
    },
    theme: {
      type: String,
      enum: ["light", "dark", "system"],
      default: "system",
    },
    publicRegistration: {
      type: Boolean,
      default: true,
    },
    currency: {
      type: String,
      enum: ["USD", "EUR", "GBP", "NPR"],
      default: "USD",
    },
    timeZone: {
      type: String,
      enum: ["America/New_York", "Etc/UTC", "Asia/Kolkata", "Asia/Kathmandu"],
      default: "Asia/Kathmandu",
    },
    sessionTimeoutMinutes: {
      type: Number,
      min: 5,
      max: 10080,
      default: 60,
    },
    twoFactorEnforced: {
      type: Boolean,
      default: false,
    },
    billingEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      default: "",
    },
    stripeCustomerId: {
      type: String,
      default: "",
      select: false,
    },
  },
  { timestamps: true, versionKey: false }
);

export default mongoose.models.SystemSettings ||
  mongoose.model("SystemSettings", SystemSettingsSchema, "system_settings");
