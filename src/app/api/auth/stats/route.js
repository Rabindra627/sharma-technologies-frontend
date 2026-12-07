import { getDashboardActivities } from "@/lib/dashboardActivity";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  buildDashboardBudgetBuckets,
  getDashboardDateRange,
} from "@/lib/dashboardDateRanges";
import { getSystemSettings } from "@/lib/systemSettings";
import Blog from "@/models/Blog";
import Client from "@/models/Client";
import Contact from "@/models/Contact";
import Project from "@/models/Project";
import User from "@/models/User";

const ACTIVITY_MODULES = {
  client: "clients",
  project: "projects",
  inquiry: "inquiries",
  user: "user-management",
  blog: "blogs",
};

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "dashboard");
    if (access.response) return access.response;

    const period = new URL(request.url).searchParams.get("period") || "today";
    const settings = await getSystemSettings();
    const dateRange = getDashboardDateRange(period, settings.timeZone);
    if (!dateRange) {
      return Response.json(
        { error: "Invalid dashboard date period" },
        { status: 400 }
      );
    }

    const createdAtRange = {
      createdAt: { $gte: dateRange.from, $lt: dateRange.to },
    };
    const bucketGranularity =
      period === "quarter" || period === "year" ? "month" : "day";
    const bucketFormat =
      bucketGranularity === "day" ? "%Y-%m-%d" : "%Y-%m";
    const [
      totalUsers,
      totalEnquiries,
      totalProjects,
      totalBlogs,
      totalClients,
      budgetRows,
      projectCategoryRows,
      activities,
    ] = await Promise.all([
      User.countDocuments(createdAtRange),
      Contact.countDocuments(createdAtRange),
      Project.countDocuments(createdAtRange),
      Blog.countDocuments(createdAtRange),
      Client.countDocuments(createdAtRange),
      Project.aggregate([
        {
          $match: {
            createdAt: { $gte: dateRange.from, $lt: dateRange.to },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: bucketFormat,
                date: "$createdAt",
                timezone: dateRange.timeZone,
              },
            },
            budget: { $sum: "$budgetAllocation" },
          },
        },
      ]),
      Project.aggregate([
        {
          $match: {
            createdAt: { $gte: dateRange.from, $lt: dateRange.to },
          },
        },
        {
          $group: {
            _id: { $ifNull: ["$category", "Other"] },
            total: { $sum: 1 },
          },
        },
        { $sort: { total: -1, _id: 1 } },
        { $limit: 6 },
      ]),
      getDashboardActivities(dateRange.from, dateRange.to),
    ]);

    const visibleActivities = access.isAdmin
      ? activities
      : activities.filter((activity) =>
          access.modules.includes(ACTIVITY_MODULES[activity.type])
        );
    const budget = buildDashboardBudgetBuckets(
      period,
      dateRange,
      budgetRows,
      dateRange.timeZone
    );

    return Response.json({
      period,
      range: {
        from: dateRange.from.toISOString(),
        to: dateRange.to.toISOString(),
        timeZone: dateRange.timeZone,
      },
      totals: {
        totalUsers,
        totalEnquiries,
        totalProjects,
        totalClients,
        totalBlogs,
      },
      budgetGranularity: budget.granularity,
      projectBudgetByPeriod: budget.buckets,
      projectsByCategory: projectCategoryRows.map((row) => ({
        name: row._id || "Other",
        total: row.total,
      })),
      activities: visibleActivities,
    });
  } catch (error) {
    console.error("Dashboard analytics error:", error);
    return Response.json(
      { error: "Unable to load dashboard analytics" },
      { status: 500 }
    );
  }
}
