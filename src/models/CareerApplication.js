import mongoose from "mongoose";
import { CAREER_AREAS } from "@/lib/career";

const ResumeFileSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    contentType: {
      type: String,
      required: true,
      enum: [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ],
    },
    size: {
      type: Number,
      required: true,
      min: 1,
      max: 4 * 1024 * 1024,
    },
    data: {
      type: Buffer,
      required: true,
    },
  },
  { _id: false }
);

const CareerApplicationSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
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
    areaOfInterest: {
      type: String,
      required: true,
      enum: CAREER_AREAS,
    },
    jobPost: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "JobPost",
      default: null,
    },
    candidateUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    jobTitle: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    portfolioUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: "",
    },
    linkedinUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: "",
    },
    resumeFile: {
      type: ResumeFileSchema,
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 50_000,
    },
    privacyConsent: {
      type: Boolean,
      required: true,
      default: false,
    },
    status: {
      type: String,
      enum: ["new", "reviewing", "shortlisted", "rejected", "hired"],
      default: "new",
    },
    assignedUserIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
    collection: "career_applications",
  }
);

export default mongoose.models.CareerApplication ||
  mongoose.model("CareerApplication", CareerApplicationSchema);
