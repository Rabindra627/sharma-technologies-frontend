import mongoose from "mongoose";
import { NextResponse } from "next/server";
import CareerApplication from "@/models/CareerApplication";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";

const APPLICATION_STATUSES = [
  "new",
  "reviewing",
  "shortlisted",
  "rejected",
  "hired",
];

export async function PATCH(request, { params }) {
  try {
    const authError = await requireDashboardAdmin(request);
    if (authError) return authError;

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

    const application = await CareerApplication.findByIdAndUpdate(
      id,
      { status: body.status },
      { new: true, runValidators: true }
    )
      .select("-resumeFile.data")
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
