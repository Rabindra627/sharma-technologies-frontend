import mongoose from "mongoose";
import { NextResponse } from "next/server";
import Project from "@/models/Project";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { validateProjectPayload } from "@/lib/projectPayload";
import User from "@/models/User";

async function validateProjectAssignments(data) {
  const assignedUserIds = data.assignedUserIds || [];
  if (
    data.managerUserId &&
    !assignedUserIds.some(
      (userId) => userId.toString() === data.managerUserId.toString()
    )
  ) {
    return "The project manager must also be assigned as a team member.";
  }
  const userIds = [
    ...new Set(
      [...assignedUserIds, data.managerUserId].filter(Boolean).map(String)
    ),
  ];
  if (!userIds.length) return null;

  const users = await User.find({
    _id: { $in: userIds },
    active: { $ne: false },
  }).select("_id");
  return users.length === userIds.length
    ? null
    : "Every manager and team member must be an active user.";
}

export async function PATCH(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "projects");
    if (access.response) return access.response;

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

    const existingProject = await Project.findById(id).select("+assignedUserIds");
    if (!existingProject) {
      return NextResponse.json({ success: false, error: "Project not found." }, { status: 404 });
    }
    if (
      !access.isAdmin &&
      !(existingProject.assignedUserIds || []).some(
        (userId) => userId.toString() === access.user._id.toString()
      ) &&
      existingProject.managerUserId?.toString() !== access.user._id.toString()
    ) {
      return NextResponse.json({ success: false, error: "Project not found." }, { status: 404 });
    }
    if (!access.isAdmin) {
      data.teamName = existingProject.teamName;
      data.managerUserId = existingProject.managerUserId;
      data.assignedUserIds = existingProject.assignedUserIds;
    }
    const assignmentError = access.isAdmin
      ? await validateProjectAssignments(data)
      : null;
    if (assignmentError) {
      return NextResponse.json(
        { success: false, error: assignmentError },
        { status: 400 }
      );
    }

    const project = await Project.findByIdAndUpdate(id, data, {
      returnDocument: "after",
      runValidators: true,
    }).select("+assignedUserIds");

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
    const access = await requireDashboardModule(request, "projects");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, error: "Invalid project ID." }, { status: 400 });
    }

    const filter = access.isAdmin
      ? { _id: id }
      : {
          _id: id,
          $or: [
            { assignedUserIds: access.user._id },
            { managerUserId: access.user._id },
          ],
        };
    const project = await Project.findOneAndDelete(filter);
    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Project deleted successfully." });
  } catch (error) {
    console.error("Failed to delete project:", error);
    return NextResponse.json({ success: false, error: "Failed to delete project." }, { status: 500 });
  }
}
