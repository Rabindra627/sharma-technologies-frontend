import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { normalizeBlogPayload } from "@/lib/blogPayload";
import {
  BlogImageValidationError,
  uploadBlogImage,
} from "@/lib/blogImageUpload";
import { findPublishedBlog } from "@/lib/blogLookup";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import Blog from "@/models/Blog";

export async function GET(_request, { params }) {
  try {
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
    const authError = await requireDashboardAdmin(request);
    if (authError) return authError;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid blog ID." },
        { status: 400 }
      );
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 5.5 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, message: "The image and post content must be under 5.5 MB." },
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
    const blog = await Blog.findById(id);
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

    blog.set({ ...data, image });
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
