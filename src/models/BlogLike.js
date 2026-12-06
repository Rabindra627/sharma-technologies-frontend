import mongoose from "mongoose";

const BlogLikeSchema = new mongoose.Schema(
  {
    blog: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Blog",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true, collection: "blog_likes" }
);

BlogLikeSchema.index({ blog: 1, user: 1 }, { unique: true });
BlogLikeSchema.index({ blog: 1 });

export default mongoose.models.BlogLike ||
  mongoose.model("BlogLike", BlogLikeSchema);
