import mongoose from "mongoose";

const BlogTranslationSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 50_000 },
    category: { type: String, trim: true, maxlength: 80 },
    readTime: { type: String, trim: true, maxlength: 50 },
    content: { type: String, trim: true, maxlength: 1_000_000 },
  },
  { _id: false }
);

const BlogSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
      maxlength: 50_000,
    },
    image: {
      type: String,
      required: true,
    },
    author: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      required: true,
    },
    readTime: {
      type: String,
      required: true,
    },
    slug: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 1_000_000,
    },
    translations: {
      ne: { type: BlogTranslationSchema, default: undefined },
      hi: { type: BlogTranslationSchema, default: undefined },
    },
     // Blog active/suspended status
  suspended: {
    type: Boolean,
    default: false,
  },
  assignedUserIds: {
    type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    default: [],
    select: false,
  },
  },
  {
    timestamps: true,
  }
);

BlogSchema.index({ slug: 1 });

export default mongoose.models.Blog ||
  mongoose.model("Blog", BlogSchema, "blogs");