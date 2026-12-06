import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import Comment from "@/models/Comment";

const COMMENT_STATUSES = ["visible", "hidden"];

export async function PATCH(request, { params }) {
  try {
    const authError = await requireDashboardAdmin(request);
    if (authError) return authError;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid comment ID." },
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

    if (
      !body ||
      typeof body.status !== "string" ||
      !COMMENT_STATUSES.includes(body.status)
    ) {
      return NextResponse.json(
        { success: false, error: "Choose a valid comment status." },
        { status: 422 }
      );
    }

    const comment = await Comment.findByIdAndUpdate(
      id,
      { status: body.status },
      { new: true, runValidators: true }
    )
      .select("blog user text status createdAt updatedAt")
      .populate("blog", "title slug")
      .populate("user", "name email")
      .lean();

    if (!comment) {
      return NextResponse.json(
        { success: false, error: "Comment not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Comment ${body.status}.`,
      data: comment,
    });
  } catch (error) {
    console.error("Failed to update comment visibility:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update comment visibility." },
      { status: 500 }
    );
  }
}
