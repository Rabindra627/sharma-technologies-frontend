import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { findPublishedBlog } from "@/lib/blogLookup";
import { requireBlogUser } from "@/lib/blogInteractionAuth";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";
import Comment from "@/models/Comment";

const MAX_COMMENT_LENGTH = 500;

export async function GET(request, { params }) {
  try {
    const { error: authError } = await requireBlogUser(request);
    if (authError) return authError;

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

    const comments = await Comment.find({
      blog: blog._id,
      status: { $ne: "hidden" },
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("user", "name avatarUrl")
      .lean();

    return NextResponse.json(
      {
        success: true,
        data: comments.map((comment) => ({
          ...comment,
          text: sanitizeRichText(comment.text || ""),
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load blog comments:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load comments." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request, { params }) {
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

    const rawText = typeof body?.text === "string" ? body.text.trim() : "";
    if (rawText.length > 50_000) {
      return NextResponse.json(
        { success: false, error: "Comment formatting is too large." },
        { status: 422 }
      );
    }
    const textValue = getRichTextText(rawText).trim();
    const text = sanitizeRichText(rawText);
    if (text.length > 50_000) {
      return NextResponse.json(
        { success: false, error: "Comment formatting is too large." },
        { status: 422 }
      );
    }
    if (!textValue || textValue.length > MAX_COMMENT_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          error: `Comments must be between 1 and ${MAX_COMMENT_LENGTH} characters.`,
        },
        { status: 422 }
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

    const comment = await Comment.create({
      blog: blog._id,
      user: user._id,
      text,
    });
    const populatedComment = await Comment.findById(comment._id)
      .populate("user", "name avatarUrl")
      .lean();

    return NextResponse.json(
      {
        success: true,
        message: "Comment posted.",
        data: populatedComment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to post blog comment:", error);
    return NextResponse.json(
      { success: false, error: "Unable to post your comment." },
      { status: 500 }
    );
  }
}
