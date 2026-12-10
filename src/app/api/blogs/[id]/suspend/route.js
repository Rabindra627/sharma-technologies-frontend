import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import Blog from "@/models/Blog";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";

export async function PATCH(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "blogs");
    if (access.response) return access.response;

    await connectDB();

    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid blog ID.",
        },
        { status: 400 }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Request body must be valid JSON." },
        { status: 400 }
      );
    }

    if (!body || typeof body.suspended !== "boolean") {
      return NextResponse.json(
        { success: false, message: "Suspended must be a boolean." },
        { status: 400 }
      );
    }

    const suspended = body.suspended;

    const filter = access.isAdmin
      ? { _id: id }
      : { _id: id, assignedUserIds: access.user._id };
    const blog = await Blog.findOneAndUpdate(
      filter,
      {
        suspended,
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!blog) {
      return NextResponse.json(
        {
          success: false,
          message: "Blog not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: suspended
          ? "Blog suspended successfully."
          : "Blog activated successfully.",
        data: blog,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Suspend Blog Error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update blog publication status.",
      },
      { status: 500 }
    );
  }
}