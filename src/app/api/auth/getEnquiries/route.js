import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { sanitizeRichText } from "@/lib/richText";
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
    const [allEnquiries, analyticsRows] = await Promise.all([
      Contact.find(filter)
        .select("+assignedUserIds")
        .sort({ createdAt: -1 }),
      Contact.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            unread: {
              $sum: {
                $cond: [
                  {
                    $in: [{ $ifNull: ["$stage", ""] }, ["", "Unread"]],
                  },
                  1,
                  0,
                ],
              },
            },
            inProgress: {
              $sum: {
                $cond: [{ $eq: ["$stage", "In Progress"] }, 1, 0],
              },
            },
            resolved: {
              $sum: {
                $cond: [{ $eq: ["$stage", "Resolved"] }, 1, 0],
              },
            },
            highPriority: {
              $sum: {
                $cond: [{ $in: ["$priority", ["Critical", "High"]] }, 1, 0],
              },
            },
          },
        },
        { $project: { _id: 0 } },
      ]),
    ]);

    return NextResponse.json({
      success: true,
      count: allEnquiries.length,
      data: allEnquiries.map((enquiry) => ({
        ...enquiry.toObject(),
        message: sanitizeRichText(enquiry.message || ""),
      })),
      analytics: analyticsRows[0] || {
        total: 0,
        unread: 0,
        inProgress: 0,
        resolved: 0,
        highPriority: 0,
      },
    }, { status: 200 });

  } catch (error) {
    return NextResponse.json({
      success: false,
      message: "Failed to fetch all enquiries",
      error: error.message,
    }, { status: 500 });
  }
}