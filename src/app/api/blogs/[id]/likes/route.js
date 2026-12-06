import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getOptionalBlogUserId, requireBlogUser } from "@/lib/blogInteractionAuth";
import { findPublishedBlog } from "@/lib/blogLookup";
import BlogLike from "@/models/BlogLike";

export async function GET(request, { params }) {
  try {
    await connectDB();
    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        { success: false, error: "Blog ID is required." },
        { status: 400 }
      );
    }

    const blog = await findPublishedBlog(id);
    if (!blog) {
      return NextResponse.json(
        { success: false, error: "Blog post not found." },
        { status: 404 }
      );
    }

    const userId = await getOptionalBlogUserId(request);
    const [count, liked] = await Promise.all([
      BlogLike.countDocuments({ blog: blog._id }),
      userId
        ? BlogLike.exists({ blog: blog._id, user: userId })
        : Promise.resolve(false),
    ]);

    return NextResponse.json(
      { success: true, count, liked: Boolean(liked) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load blog likes:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load likes." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function PUT(request, { params }) {
  try {
    const { user, error: authError } = await requireBlogUser(request);
    if (authError) return authError;

    const { id } = await params;
    if (typeof id !== "string" || !id.trim()) {
      return NextResponse.json(
        { success: false, error: "Invalid blog ID." },
        { status: 400 }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Request body must be valid JSON." },
        { status: 400 }
      );
    }

    if (typeof body?.liked !== "boolean") {
      return NextResponse.json(
        { success: false, error: "Liked must be a boolean." },
        { status: 400 }
      );
    }

    await connectDB();
    const blog = await findPublishedBlog(id);
    if (!blog) {
      return NextResponse.json(
        { success: false, error: "Blog post not found." },
        { status: 404 }
      );
    }

    if (body.liked) {
      try {
        await BlogLike.create({ blog: blog._id, user: user._id });
      } catch (error) {
        if (error?.code !== 11000) throw error;
      }
    } else {
      await BlogLike.deleteOne({ blog: blog._id, user: user._id });
    }

    const [count, liked] = await Promise.all([
      BlogLike.countDocuments({ blog: blog._id }),
      BlogLike.exists({ blog: blog._id, user: user._id }),
    ]);

    return NextResponse.json({
      success: true,
      count,
      liked: Boolean(liked),
    });
  } catch (error) {
    console.error("Failed to update blog like:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update your like." },
      { status: 500 }
    );
  }
}
