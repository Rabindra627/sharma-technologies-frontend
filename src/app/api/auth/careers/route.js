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
const PAGE_SIZE = 20;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "careers");
    if (access.response) return access.response;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "all";
    const search = (searchParams.get("q") || "").trim().slice(0, 100);
    const page = Number(searchParams.get("page") || 1);

    if (status !== "all" && !APPLICATION_STATUSES.includes(status)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid application status." },
        { status: 400 }
      );
    }
    if (!Number.isSafeInteger(page) || page < 1) {
      return NextResponse.json(
        { success: false, error: "Choose a valid page number." },
        { status: 400 }
      );
    }

    const filter = access.isAdmin
      ? {}
      : { assignedUserIds: access.user._id };
    if (status !== "all") filter.status = status;
    if (search) {
      const expression = new RegExp(escapeRegExp(search), "i");
      filter.$or = [
        { fullName: expression },
        { email: expression },
        { areaOfInterest: expression },
        { jobTitle: expression },
      ];
    }

    const [applications, total, groupedStatuses] = await Promise.all([
      CareerApplication.find(filter)
        .select("-resumeFile.data +assignedUserIds")
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      CareerApplication.countDocuments(filter),
      CareerApplication.aggregate([
        { $match: filter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const counts = Object.fromEntries(
      APPLICATION_STATUSES.map((applicationStatus) => [applicationStatus, 0])
    );
    for (const row of groupedStatuses) {
      if (APPLICATION_STATUSES.includes(row._id)) {
        counts[row._id] = row.count;
      }
    }
    counts.total = groupedStatuses.reduce((sum, row) => sum + row.count, 0);

    return NextResponse.json(
      {
        success: true,
        data: applications,
        counts,
        pagination: {
          page,
          pageSize: PAGE_SIZE,
          total,
          totalPages: Math.ceil(total / PAGE_SIZE),
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load career applications:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load career applications." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
