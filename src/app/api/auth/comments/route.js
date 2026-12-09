import { NextResponse } from "next/server";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import Blog from "@/models/Blog";
import Comment from "@/models/Comment";

const COMMENT_STATUSES = ["visible", "hidden"];
const PAGE_SIZE = 25;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "blogs");
    if (access.response) return access.response;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "all";
    const search = (searchParams.get("q") || "").trim().slice(0, 100);
    const page = Number(searchParams.get("page") || 1);

    if (status !== "all" && !COMMENT_STATUSES.includes(status)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid comment status." },
        { status: 400 }
      );
    }
    if (!Number.isSafeInteger(page) || page < 1) {
      return NextResponse.json(
        { success: false, error: "Choose a valid page number." },
        { status: 400 }
      );
    }

    const baseFilter = {};
    if (!access.isAdmin) {
      const assignedBlogs = await Blog.find({
        assignedUserIds: access.user._id,
      }).select("_id");
      baseFilter.blog = { $in: assignedBlogs.map((blog) => blog._id) };
    }
    const filter = { ...baseFilter };
    if (status === "visible") filter.status = { $ne: "hidden" };
    if (status === "hidden") filter.status = "hidden";
    if (search) filter.text = new RegExp(escapeRegExp(search), "i");

    const [comments, total, statusCounts] = await Promise.all([
      Comment.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .populate("blog", "title slug")
        .populate("user", "name email")
        .lean(),
      Comment.countDocuments(filter),
      Comment.aggregate([
        { $match: baseFilter },
        {
          $group: {
            _id: { $ifNull: ["$status", "visible"] },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const counts = { total: 0, visible: 0, hidden: 0 };
    for (const row of statusCounts) {
      if (COMMENT_STATUSES.includes(row._id)) counts[row._id] = row.count;
      counts.total += row.count;
    }

    return NextResponse.json(
      {
        success: true,
        data: comments,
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
    console.error("Failed to load dashboard comments:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load comments." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
