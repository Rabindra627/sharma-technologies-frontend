import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { connectDB } from "@/lib/mongodb";
import Blog from "@/models/Blog";
import CareerApplication from "@/models/CareerApplication";
import Client from "@/models/Client";
import Contact from "@/models/Contact";
import Project from "@/models/Project";
import User from "@/models/User";

const assignmentModels = {
  projects: Project,
  inquiries: Contact,
  careers: CareerApplication,
  clients: Client,
  blogs: Blog,
};

export async function PATCH(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const Model = assignmentModels[body?.module];
  if (!Model || !mongoose.isValidObjectId(body?.recordId)) {
    return NextResponse.json(
      { success: false, error: "Choose a valid record to assign." },
      { status: 400 }
    );
  }
  if (
    !Array.isArray(body.assignedUserIds) ||
    body.assignedUserIds.some(
      (userId) => typeof userId !== "string" || !mongoose.isValidObjectId(userId)
    )
  ) {
    return NextResponse.json(
      { success: false, error: "Choose valid users for this assignment." },
      { status: 400 }
    );
  }

  const assignedUserIds = [...new Set(body.assignedUserIds)];
  try {
    await connectDB();
    const activeUsers = assignedUserIds.length
      ? await User.find({
          _id: { $in: assignedUserIds },
          active: { $ne: false },
        }).select("_id")
      : [];
    if (activeUsers.length !== assignedUserIds.length) {
      return NextResponse.json(
        { success: false, error: "Assignments can only be made to active users." },
        { status: 400 }
      );
    }

    const updates = { assignedUserIds };
    if (body.module === "projects") {
      if (
        typeof body.teamName !== "string" ||
        body.teamName.trim().length > 120 ||
        !["internal", "client-facing"].includes(body.projectType)
      ) {
        return NextResponse.json(
          { success: false, error: "Enter valid project team details." },
          { status: 400 }
        );
      }

      const managerUserId = body.managerUserId || null;
      if (
        managerUserId !== null &&
        (typeof managerUserId !== "string" ||
          !mongoose.isValidObjectId(managerUserId) ||
          !activeUsers.some((user) => user._id.toString() === managerUserId))
      ) {
        return NextResponse.json(
          { success: false, error: "The project manager must be an assigned active user." },
          { status: 400 }
        );
      }
      updates.teamName = body.teamName.trim();
      updates.projectType = body.projectType;
      updates.managerUserId = managerUserId;
    }

    const record = await Model.findByIdAndUpdate(body.recordId, updates, {
      returnDocument: "after",
      runValidators: true,
    }).select("+assignedUserIds");
    if (!record) {
      return NextResponse.json(
        { success: false, error: "Record not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: record._id,
        assignedUserIds: record.assignedUserIds || [],
        ...(body.module === "projects"
          ? {
              projectType: record.projectType,
              teamName: record.teamName,
              managerUserId: record.managerUserId,
            }
          : {}),
      },
    });
  } catch (error) {
    console.error("Failed to update record assignments:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update record assignments." },
      { status: 500 }
    );
  }
}
