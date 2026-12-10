import mongoose from "mongoose";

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