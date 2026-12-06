import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { normalizeBlogPayload } from "@/lib/blogPayload";
import {
  BlogImageValidationError,
  MAX_BLOG_IMAGE_BYTES,
  uploadBlogImage,
} from "@/lib/blogImageUpload";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import Blog from "@/models/Blog";

const MAX_REQUEST_BYTES = MAX_BLOG_IMAGE_BYTES + 512 * 1024;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") || 1);
    const limit = Number(searchParams.get("limit") || 10);
    const category = (searchParams.get("category") || "").trim().slice(0, 80);

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid page or page size." },
        { status: 400 }
      );
    }

    const pageSize = Math.min(limit, 50);
    const filter = { suspended: { $ne: true } };
    if (category) filter.category = new RegExp(escapeRegExp(category), "i");

    const [blogs, totalBlogs] = await Promise.all([
      Blog.find(filter)
        .select("title description image author category readTime slug createdAt updatedAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      Blog.countDocuments(filter),
    ]);

    return NextResponse.json(
      {
        success: true,
        count: blogs.length,
        pagination: {
          totalBlogs,
          currentPage: page,
          totalPages: Math.ceil(totalBlogs / pageSize),
        },
        data: blogs,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load published blogs:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load blog posts." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request) {
  try {
    const authError = await requireDashboardAdmin(request);
    if (authError) return authError;

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        { success: false, message: "The image and post content must be under 5.5 MB." },
        { status: 413 }
      );
    }

    const contentType = request.headers.get("content-type")?.toLowerCase() || "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { success: false, message: "Submit the blog post as multipart form data." },
        { status: 415 }
      );
    }

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { success: false, message: "Submit a valid blog post." },
        { status: 400 }
      );
    }

    const { data, error } = normalizeBlogPayload(formData);
    if (error) {
      return NextResponse.json({ success: false, message: error }, { status: 422 });
    }

    await connectDB();
    if (await Blog.exists({ slug: data.slug })) {
      return NextResponse.json(
        { success: false, message: "A blog with this slug already exists." },
        { status: 409 }
      );
    }

    const imageFile = formData.get("image");
    const image = await uploadBlogImage(imageFile);
    const blog = await Blog.create({
      ...data,
      image,
      suspended: false,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Blog post created successfully.",
        data: blog,
      },
      { status: 201 }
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
        { success: false, message: "A blog with this slug already exists." },
        { status: 409 }
      );
    }

    console.error("Failed to create blog post:", error);
    return NextResponse.json(
      { success: false, message: "Unable to create the blog post." },
      { status: 500 }
    );
  }
}
