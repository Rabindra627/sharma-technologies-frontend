import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import Contact from "@/models/Contact"; // Adjust import path to match your project

async function dbConnect() {
  if (mongoose.connection.readyState >= 1) return;
  return mongoose.connect(process.env.MONGODB_URI);
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "inquiries");
    if (access.response) return access.response;

    await dbConnect();
    const archived = new URL(request.url).searchParams.get("archived") === "true";
    const filter = {
      archived: archived ? true : { $ne: true },
      ...(access.isAdmin ? {} : { assignedUserIds: access.user._id }),
    };
    const allEnquiries = await Contact.find(filter)
      .select("+assignedUserIds")
      .sort({ createdAt: -1 });

    return NextResponse.json({
      success: true,
      count: allEnquiries.length,
      data: allEnquiries,
    }, { status: 200 });

  } catch (error) {
    return NextResponse.json({
      success: false,
      message: "Failed to fetch all enquiries",
      error: error.message,
    }, { status: 500 });
  }
}