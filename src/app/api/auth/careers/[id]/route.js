import mongoose from "mongoose";
import { NextResponse } from "next/server";
import CareerApplication from "@/models/CareerApplication";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";

const APPLICATION_STATUSES = [
  "new",
  "reviewing",
  "shortlisted",
  "rejected",
  "hired",
];

export async function PATCH(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "careers");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid application ID." },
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
      !APPLICATION_STATUSES.includes(body.status)
    ) {
      return NextResponse.json(
        { success: false, error: "Choose a valid application status." },
        { status: 422 }
      );
    }

    const filter = access.isAdmin
      ? { _id: id }
      : { _id: id, assignedUserIds: access.user._id };
    const application = await CareerApplication.findOneAndUpdate(
      filter,
      { status: body.status },
      { returnDocument: "after", runValidators: true }
    )
      .select("-resumeFile.data +assignedUserIds")
      .lean();

    if (!application) {
      return NextResponse.json(
        { success: false, error: "Career application not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Application status updated.",
      data: application,
    });
  } catch (error) {
    console.error("Failed to update career application:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update the application status." },
      { status: 500 }
    );
  }
}
