import mongoose from "mongoose";
import {
  JOB_POST_STATUSES,
  JOB_POST_TYPES,
  JOB_POST_WORK_MODES,
} from "@/lib/jobPostOptions";

const JobPostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    department: { type: String, trim: true, maxlength: 80, default: "" },
    employmentType: {
      type: String,
      enum: JOB_POST_TYPES,
      default: "full_time",
    },
    workMode: {
      type: String,
      enum: JOB_POST_WORK_MODES,
      default: "onsite",
    },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    experienceLevel: { type: String, trim: true, maxlength: 80, default: "" },
    salaryRange: { type: String, trim: true, maxlength: 120, default: "" },
    summary: { type: String, required: true, trim: true, maxlength: 50_000 },
    description: { type: String, required: true, trim: true, maxlength: 50_000 },
    requirements: { type: String, trim: true, maxlength: 50_000, default: "" },
    responsibilities: { type: String, trim: true, maxlength: 50_000, default: "" },
    translations: {
      ne: {
        title: { type: String, trim: true, maxlength: 120 },
        department: { type: String, trim: true, maxlength: 80 },
        location: { type: String, trim: true, maxlength: 120 },
        experienceLevel: { type: String, trim: true, maxlength: 80 },
        salaryRange: { type: String, trim: true, maxlength: 120 },
        summary: { type: String, trim: true, maxlength: 50_000 },
        description: { type: String, trim: true, maxlength: 50_000 },
        requirements: { type: String, trim: true, maxlength: 50_000 },
        responsibilities: { type: String, trim: true, maxlength: 50_000 },
      },
      hi: {
        title: { type: String, trim: true, maxlength: 120 },
        department: { type: String, trim: true, maxlength: 80 },
        location: { type: String, trim: true, maxlength: 120 },
        experienceLevel: { type: String, trim: true, maxlength: 80 },
        salaryRange: { type: String, trim: true, maxlength: 120 },
        summary: { type: String, trim: true, maxlength: 50_000 },
        description: { type: String, trim: true, maxlength: 50_000 },
        requirements: { type: String, trim: true, maxlength: 50_000 },
        responsibilities: { type: String, trim: true, maxlength: 50_000 },
      },
    },
    status: {
      type: String,
      enum: JOB_POST_STATUSES,
      default: "draft",
      index: true,
    },
    publishedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  {
    timestamps: true,
    collection: "career_job_posts",
  }
);

JobPostSchema.index({ employmentType: 1, status: 1, createdAt: -1 });
JobPostSchema.index({ createdAt: -1 });

export default mongoose.models.JobPost ||
  mongoose.model("JobPost", JobPostSchema);
