import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { JOB_POST_STATUSES, JOB_POST_TYPES } from "@/lib/jobPostOptions";
import {
  normalizeJobPostPayload,
  validateJobPostTranslations,
} from "@/lib/jobPostValidation";
import JobPost from "@/models/JobPost";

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
    const type = searchParams.get("type") || "all";
    const period = searchParams.get("period") || "all";
    const search = (searchParams.get("q") || "").trim().slice(0, 100);
    const page = Number(searchParams.get("page") || 1);

    if (status !== "all" && !JOB_POST_STATUSES.includes(status)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid job post status." },
        { status: 400 }
      );
    }
    if (type !== "all" && !JOB_POST_TYPES.includes(type)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid employment type." },
        { status: 400 }
      );
    }
    if (!["all", "month", "year"].includes(period)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid reporting period." },
        { status: 400 }
      );
    }
    if (!Number.isSafeInteger(page) || page < 1) {
      return NextResponse.json(
        { success: false, error: "Choose a valid page number." },
        { status: 400 }
      );
    }

    await connectDB();
    const filter = {};
    if (status !== "all") filter.status = status;
    if (type !== "all") filter.employmentType = type;
    if (period === "month") {
      filter.createdAt = { $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) };
    } else if (period === "year") {
      filter.createdAt = { $gte: new Date(new Date().getFullYear(), 0, 1) };
    }
    if (search) {
      const expression = new RegExp(escapeRegExp(search), "i");
      filter.$or = [
        { title: expression },
        { department: expression },
        { location: expression },
        { summary: expression },
      ];
    }

    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const yearStart = new Date(new Date().getFullYear(), 0, 1);
    const [
      jobs,
      total,
      groupedStatuses,
      createdThisMonth,
      createdThisYear,
      groupedTypes,
    ] = await Promise.all([
      JobPost.find(filter)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      JobPost.countDocuments(filter),
      JobPost.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      JobPost.countDocuments({ createdAt: { $gte: monthStart } }),
      JobPost.countDocuments({ createdAt: { $gte: yearStart } }),
      JobPost.aggregate([
        { $group: { _id: "$employmentType", count: { $sum: 1 } } },
      ]),
    ]);

    const statusCounts = Object.fromEntries(
      JOB_POST_STATUSES.map((jobStatus) => [jobStatus, 0])
    );
    for (const row of groupedStatuses) {
      if (JOB_POST_STATUSES.includes(row._id)) statusCounts[row._id] = row.count;
    }

    const typeCounts = Object.fromEntries(
      JOB_POST_TYPES.map((jobType) => [jobType, 0])
    );
    for (const row of groupedTypes) {
      if (JOB_POST_TYPES.includes(row._id)) typeCounts[row._id] = row.count;
    }

    return NextResponse.json(
      {
        success: true,
        data: jobs,
        stats: {
          total: Object.values(statusCounts).reduce((sum, count) => sum + count, 0),
          ...statusCounts,
          createdThisMonth,
          createdThisYear,
          byType: typeCounts,
        },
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
    console.error("Failed to load job posts:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load job posts." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request) {
  try {
    const access = await requireDashboardModule(request, "careers");
    if (access.response) return access.response;

    let payload;
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Request body must be valid JSON." },
        { status: 400 }
      );
    }

    const { data, error } = normalizeJobPostPayload(payload);
    if (error) {
      return NextResponse.json({ success: false, error }, { status: 422 });
    }
    const translationError = validateJobPostTranslations(data);
    if (translationError) {
      return NextResponse.json(
        { success: false, error: translationError },
        { status: 422 }
      );
    }

    await connectDB();
    const job = await JobPost.create({
      ...data,
      publishedAt: data.status === "active" ? new Date() : null,
      createdBy: access.user._id,
      updatedBy: access.user._id,
    });

    return NextResponse.json(
      { success: true, message: "Job post created.", data: job },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create job post:", error);
    return NextResponse.json(
      { success: false, error: "Unable to create the job post." },
      { status: 500 }
    );
  }
}
