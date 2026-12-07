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

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "projects");
    if (access.response) return access.response;

    const filter = access.isAdmin
      ? {}
      : {
          $or: [
            { assignedUserIds: access.user._id },
            { managerUserId: access.user._id },
          ],
        };
    const projects = await Project.find(filter)
      .select("+assignedUserIds")
      .sort({ createdAt: -1 });
    return NextResponse.json({ success: true, data: projects }, { status: 200 });
  } catch (error) {
    console.error("Failed to load projects:", error);
    return NextResponse.json({ success: false, error: "Failed to load projects." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const access = await requireDashboardModule(request, "projects");
    if (access.response) return access.response;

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

    if (!access.isAdmin) {
      data.managerUserId = access.user._id;
      data.assignedUserIds = [access.user._id];
    }
    const assignmentError = await validateProjectAssignments(data);
    if (assignmentError) {
      return NextResponse.json(
        { success: false, error: assignmentError },
        { status: 400 }
      );
    }

    const project = await Project.create(data);
    return NextResponse.json(
      { success: true, message: "Project successfully created.", data: project },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create project:", error);
    if (error.name === "ValidationError") {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    if (error.code === 11000) {
      return NextResponse.json(
        { success: false, error: "A project with this generated ID already exists. Please retry." },
        { status: 409 }
      );
    }
    return NextResponse.json({ success: false, error: "Failed to create project." }, { status: 500 });
  }
}
