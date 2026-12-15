import mongoose from "mongoose";
import User from "@/models/User";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { normalizeBlogPayload } from "@/lib/blogPayload";
import {
  BlogImageValidationError,
  MAX_BLOG_IMAGE_BYTES,
  uploadBlogImage,
} from "@/lib/blogImageUpload";
import { findPublishedBlog } from "@/lib/blogLookup";
import { requireBlogUser } from "@/lib/blogInteractionAuth";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import Blog from "@/models/Blog";

export async function GET(request, { params }) {
  try {
    const { error: authError } = await requireBlogUser(request);
    if (authError) return authError;

    await connectDB();
    const { id } = await params;
    const blog = await findPublishedBlog(id);

    if (!blog) {
      return NextResponse.json(
        { success: false, error: "Blog post not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, data: blog },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load blog post:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load the blog post." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function PUT(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "blogs");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid blog ID." },
        { status: 400 }
      );
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_BLOG_IMAGE_BYTES + 2 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, message: "The image and post content must be under 7 MB." },
        { status: 413 }
      );
    }

    const contentType = request.headers.get("content-type")?.toLowerCase() || "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { success: false, message: "Submit the blog update as multipart form data." },
        { status: 415 }
      );
    }

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { success: false, message: "Submit a valid blog update." },
        { status: 400 }
      );
    }

    const { data, error } = normalizeBlogPayload(formData);
    if (error) {
      return NextResponse.json({ success: false, message: error }, { status: 422 });
    }

    await connectDB();
    const filter = access.isAdmin
      ? { _id: id }
      : { _id: id, assignedUserIds: access.user._id };
    const blog = await Blog.findOne(filter).select("+assignedUserIds");
    if (!blog) {
      return NextResponse.json(
        { success: false, message: "Blog post not found." },
        { status: 404 }
      );
    }

    if (await Blog.exists({ slug: data.slug, _id: { $ne: id } })) {
      return NextResponse.json(
        { success: false, message: "Another blog already uses this slug." },
        { status: 409 }
      );
    }

    const imageFile = formData.get("image");
    const image =
      imageFile === null
        ? blog.image
        : await uploadBlogImage(imageFile, "blogs");

    const updates = { ...data, image };
    if (access.isAdmin && formData.has("assignedUserIds")) {
      let assignedUserIds;
      try {
        assignedUserIds = JSON.parse(formData.get("assignedUserIds") || "[]");
      } catch {
        return NextResponse.json(
          { success: false, message: "Assigned users must be a valid list." },
          { status: 400 }
        );
      }
      if (
        !Array.isArray(assignedUserIds) ||
        assignedUserIds.some(
          (userId) => typeof userId !== "string" || !mongoose.isValidObjectId(userId)
        )
      ) {
        return NextResponse.json(
          { success: false, message: "Choose valid assigned users." },
          { status: 400 }
        );
      }
      const uniqueIds = [...new Set(assignedUserIds)];
      const users = uniqueIds.length
        ? await User.find({
            _id: { $in: uniqueIds },
            active: { $ne: false },
          }).select("_id")
        : [];
      if (users.length !== uniqueIds.length) {
        return NextResponse.json(
          { success: false, message: "Assignments can only be made to active users." },
          { status: 400 }
        );
      }
      updates.assignedUserIds = uniqueIds;
    }

    blog.set(updates);
    await blog.save();

    return NextResponse.json(
      {
        success: true,
        message: "Blog post updated successfully.",
        data: blog,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof BlogImageValidationError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 }
      );
    }
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, message: "Another blog already uses this slug." },
        { status: 409 }
      );
    }

    console.error("Failed to update blog post:", error);
    return NextResponse.json(
      { success: false, message: "Unable to update the blog post." },
      { status: 500 }
    );
  }
}
