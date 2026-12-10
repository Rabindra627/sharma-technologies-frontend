import mongoose from "mongoose";

const OrganizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 180,
    },
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    registrationNumber: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    taxId: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: "",
    },
    website: {
      type: String,
      trim: true,
      maxlength: 255,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      maxlength: 255,
      default: "",
    },
    city: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    country: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    industry: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    size: {
      type: String,
      enum: ["", "1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"],
      default: "",
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    bannerUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: "",
    },
    logoUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: "",
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true, versionKey: false, collection: "organizations" }
);

OrganizationSchema.index({ slug: 1 }, { unique: true });
OrganizationSchema.index(
  { registrationNumber: 1 },
  { unique: true, sparse: true }
);
OrganizationSchema.index(
  { taxId: 1 },
  { unique: true, sparse: true }
);

export default mongoose.models.Organization ||
  mongoose.model("Organization", OrganizationSchema);
