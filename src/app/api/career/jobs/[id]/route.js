import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import JobPost from "@/models/JobPost";

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, error: "This job opening could not be found." },
        { status: 404 }
      );
    }

    await connectDB();
    const job = await JobPost.findOne({ _id: id, status: "active" })
      .select(
        "title department employmentType workMode location experienceLevel salaryRange summary description requirements responsibilities translations publishedAt"
      )
      .lean();

    if (!job) {
      return NextResponse.json(
        { success: false, error: "This job opening is no longer available." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, data: job },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load job opening:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load this job opening." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
