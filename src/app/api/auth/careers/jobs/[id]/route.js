import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  normalizeJobPostPayload,
  validateJobPostTranslations,
} from "@/lib/jobPostValidation";
import JobPost from "@/models/JobPost";

export async function PATCH(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "careers");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid job post ID." },
        { status: 400 }
      );
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Request body must be valid JSON." },
        { status: 400 }
      );
    }

    const { data, error } = normalizeJobPostPayload(payload, true);
    if (error) {
      return NextResponse.json({ success: false, error }, { status: 422 });
    }

    await connectDB();
    const job = await JobPost.findById(id);
    if (!job) {
      return NextResponse.json(
        { success: false, error: "Job post not found." },
        { status: 404 }
      );
    }

    const nextJob = { ...job.toObject(), ...data };
    const translationError = validateJobPostTranslations(nextJob);
    if (translationError) {
      return NextResponse.json(
        { success: false, error: translationError },
        { status: 422 }
      );
    }

    if (data.status === "active" && job.status !== "active") {
      data.publishedAt = new Date();
    }
    data.updatedBy = access.user._id;
    Object.assign(job, data);
    await job.save();

    return NextResponse.json({
      success: true,
      message: "Job post updated.",
      data: job,
    });
  } catch (error) {
    console.error("Failed to update job post:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update the job post." },
      { status: 500 }
    );
  }
}
