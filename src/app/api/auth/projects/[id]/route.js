import mongoose from "mongoose";
import { NextResponse } from "next/server";
import Project from "@/models/Project";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { validateProjectPayload } from "@/lib/projectPayload";

export async function PATCH(request, { params }) {
  try {
    const authError = await requireDashboardAdmin(request);
    if (authError) return authError;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, error: "Invalid project ID." }, { status: 400 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: "Request body must be valid JSON." }, { status: 400 });
    }

    const { data, error } = validateProjectPayload(body);
    if (error) {
      return NextResponse.json({ success: false, error }, { status: 422 });
    }

    const project = await Project.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    });

    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Project updated successfully.", data: project });
  } catch (error) {
    console.error("Failed to update project:", error);
    if (error.name === "ValidationError") {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    return NextResponse.json({ success: false, error: "Failed to update project." }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const authError = await requireDashboardAdmin(request);
    if (authError) return authError;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, error: "Invalid project ID." }, { status: 400 });
    }

    const project = await Project.findByIdAndDelete(id);
    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Project deleted successfully." });
  } catch (error) {
    console.error("Failed to delete project:", error);
    return NextResponse.json({ success: false, error: "Failed to delete project." }, { status: 500 });
  }
}
