import { getDashboardActivities } from "@/lib/dashboardActivity";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import Blog from "@/models/Blog";
import Client from "@/models/Client";
import Contact from "@/models/Contact";
import Project from "@/models/Project";
import User from "@/models/User";

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

function getActivityRange(request) {
  const searchParams = new URL(request.url).searchParams;
  const fromValue = searchParams.get("from");
  const toValue = searchParams.get("to");

  if (Boolean(fromValue) !== Boolean(toValue)) {
    return null;
  }

  if (fromValue && toValue) {
    const from = new Date(fromValue);
    const to = new Date(toValue);
    const duration = to.getTime() - from.getTime();

    if (
      Number.isNaN(from.getTime()) ||
      Number.isNaN(to.getTime()) ||
      duration <= 0 ||
      duration > 26 * 60 * 60 * 1000
    ) {
      return null;
    }

    return { from, to };
  }

  const from = new Date();
  from.setUTCHours(0, 0, 0, 0);
  return { from, to: new Date(from.getTime() + DAY_IN_MILLISECONDS) };
}

function buildMonthlyBuckets(currentDate, rows) {
  const currentMonth = new Date(
    Date.UTC(currentDate.getUTCFullYear(), currentDate.getUTCMonth(), 1)
  );
  const firstMonth = new Date(
    Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() - 5, 1)
  );
  const totalsByMonth = new Map(rows.map((row) => [row._id, row.budget]));

  return Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date(
      Date.UTC(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + index, 1)
    );
    const key = `${monthDate.getUTCFullYear()}-${String(
      monthDate.getUTCMonth() + 1
    ).padStart(2, "0")}`;

    return {
      month: new Intl.DateTimeFormat("en", {
        month: "short",
        timeZone: "UTC",
      }).format(monthDate),
      budget: totalsByMonth.get(key) || 0,
    };
  });
}

export async function GET(request) {
  try {
    const authorizationError = await requireDashboardAdmin(request);
    if (authorizationError) {
      return authorizationError;
    }

    const activityRange = getActivityRange(request);
    if (!activityRange) {
      return Response.json(
        { error: "Invalid activity date range" },
        { status: 400 }
      );
    }

    const now = new Date();
    const currentMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    );
    const firstChartMonth = new Date(
      Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() - 5, 1)
    );
    const nextMonth = new Date(
      Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() + 1, 1)
    );
    const [
      totalUsers,
      totalEnquiries,
      totalProjects,
      totalBlogs,
      totalClients,
      monthlyBudgetRows,
      projectCategoryRows,
      activities,
    ] = await Promise.all([
      User.countDocuments(),
      Contact.countDocuments(),
      Project.countDocuments(),
      Blog.countDocuments(),
      Client.countDocuments(),
      Project.aggregate([
        {
          $match: {
            createdAt: { $gte: firstChartMonth, $lt: nextMonth },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m",
                date: "$createdAt",
                timezone: "UTC",
              },
            },
            budget: { $sum: "$budgetAllocation" },
          },
        },
      ]),
      Project.aggregate([
        {
          $group: {
            _id: { $ifNull: ["$category", "Other"] },
            total: { $sum: 1 },
          },
        },
        { $sort: { total: -1, _id: 1 } },
        { $limit: 6 },
      ]),
      getDashboardActivities(activityRange.from, activityRange.to),
    ]);

    return Response.json({
      totals: {
        totalUsers,
        totalEnquiries,
        totalProjects,
        totalClients,
        totalBlogs,
      },
      projectBudgetByMonth: buildMonthlyBuckets(now, monthlyBudgetRows),
      projectsByCategory: projectCategoryRows.map((row) => ({
        name: row._id || "Other",
        total: row.total,
      })),
      activities,
    });
  } catch (error) {
    console.error("Dashboard analytics error:", error);
    return Response.json(
      { error: "Unable to load dashboard analytics" },
      { status: 500 }
    );
  }
}
