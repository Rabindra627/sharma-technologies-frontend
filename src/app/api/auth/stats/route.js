import { getDashboardActivities } from "@/lib/dashboardActivity";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  buildDashboardBudgetBuckets,
  getDashboardDateRange,
} from "@/lib/dashboardDateRanges";
import { getSystemSettings } from "@/lib/systemSettings";
import Blog from "@/models/Blog";
import CareerApplication from "@/models/CareerApplication";
import Client from "@/models/Client";
import Contact from "@/models/Contact";
import Project from "@/models/Project";
import User from "@/models/User";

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
    const accessibleModules = new Set(
      access.isAdmin
        ? access.availableModules.map((module) => module.id)
        : access.modules
    );
    const canAccess = (module) => accessibleModules.has(module);
    const projectFilter = access.isAdmin
      ? {}
      : {
          $or: [
            { assignedUserIds: access.user._id },
            { managerUserId: access.user._id },
          ],
        };
    const inquiryFilter = access.isAdmin
      ? {}
      : { assignedUserIds: access.user._id };
    const careerFilter = access.isAdmin
      ? {}
      : { assignedUserIds: access.user._id };
    const clientFilter = access.isAdmin
      ? {}
      : { assignedUserIds: access.user._id };
    const blogFilter = access.isAdmin
      ? {}
      : { assignedUserIds: access.user._id };
    const bucketGranularity =
      period === "quarter" || period === "year" ? "month" : "day";
    const bucketFormat =
      bucketGranularity === "day" ? "%Y-%m-%d" : "%Y-%m";
    const [
      totalUsers,
      totalEnquiries,
      totalProjects,
      totalCareerApplications,
      totalBlogs,
      totalClients,
      budgetRows,
      projectCategoryRows,
      activities,
    ] = await Promise.all([
      canAccess("user-management")
        ? User.countDocuments(createdAtRange)
        : null,
      canAccess("inquiries")
        ? Contact.countDocuments({ ...createdAtRange, ...inquiryFilter })
        : null,
      canAccess("projects")
        ? Project.countDocuments({ ...createdAtRange, ...projectFilter })
        : null,
      canAccess("careers")
        ? CareerApplication.countDocuments({
            ...createdAtRange,
            ...careerFilter,
          })
        : null,
      canAccess("blogs")
        ? Blog.countDocuments({ ...createdAtRange, ...blogFilter })
        : null,
      canAccess("clients")
        ? Client.countDocuments({ ...createdAtRange, ...clientFilter })
        : null,
      canAccess("projects")
        ? Project.aggregate([
            {
              $match: {
                createdAt: { $gte: dateRange.from, $lt: dateRange.to },
                ...projectFilter,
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
          ])
        : [],
      canAccess("projects")
        ? Project.aggregate([
            {
              $match: {
                createdAt: { $gte: dateRange.from, $lt: dateRange.to },
                ...projectFilter,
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
          ])
        : [],
      getDashboardActivities(dateRange.from, dateRange.to, {
        user: access.user,
        isAdmin: access.isAdmin,
        modules: [...accessibleModules],
      }),
    ]);

    const budget = buildDashboardBudgetBuckets(
      period,
      dateRange,
      budgetRows,
      dateRange.timeZone
    );

    const totals = {};
    if (canAccess("user-management")) totals.totalUsers = totalUsers;
    if (canAccess("inquiries")) totals.totalEnquiries = totalEnquiries;
    if (canAccess("projects")) totals.totalProjects = totalProjects;
    if (canAccess("careers")) {
      totals.totalCareerApplications = totalCareerApplications;
    }
    if (canAccess("clients")) totals.totalClients = totalClients;
    if (canAccess("blogs")) totals.totalBlogs = totalBlogs;

    return Response.json({
      period,
      modules: [...accessibleModules],
      range: {
        from: dateRange.from.toISOString(),
        to: dateRange.to.toISOString(),
        timeZone: dateRange.timeZone,
      },
      totals,
      ...(canAccess("projects")
        ? {
            budgetGranularity: budget.granularity,
            projectBudgetByPeriod: budget.buckets,
            projectsByCategory: projectCategoryRows.map((row) => ({
              name: row._id || "Other",
              total: row.total,
            })),
          }
        : {}),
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
