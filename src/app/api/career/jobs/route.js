import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import JobPost from "@/models/JobPost";

export async function GET() {
  try {
    await connectDB();
    const jobs = await JobPost.find({ status: "active" })
      .select(
        "title department employmentType workMode location experienceLevel salaryRange summary description requirements responsibilities translations publishedAt"
      )
      .sort({ publishedAt: -1, createdAt: -1 })
      .lean();

    return NextResponse.json(
      { success: true, data: jobs },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load active job posts:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load current openings." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
