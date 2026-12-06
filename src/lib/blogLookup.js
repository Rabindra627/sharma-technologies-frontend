import mongoose from "mongoose";
import Blog from "@/models/Blog";

export function findPublishedBlog(identifier) {
  if (mongoose.isValidObjectId(identifier)) {
    return Blog.findOne({
      _id: identifier,
      suspended: { $ne: true },
    });
  }

  return Blog.findOne({
    slug: identifier.toLowerCase(),
    suspended: { $ne: true },
  });
}
