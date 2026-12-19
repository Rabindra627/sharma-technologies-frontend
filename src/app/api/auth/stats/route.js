import { getDashboardActivities } from "@/lib/dashboardActivity";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  buildDashboardBudgetBuckets,
  getDashboardCustomDateRange,
  getDashboardDateRange,
} from "@/lib/dashboardDateRanges";
import { getSystemSettings } from "@/lib/systemSettings";
import AttendanceRecord from "@/models/AttendanceRecord";
import Blog from "@/models/Blog";
import CareerApplication from "@/models/CareerApplication";
import Client from "@/models/Client";
import Contact from "@/models/Contact";
import Department from "@/models/Department";
import Employee from "@/models/Employee";
import PayrollRecord from "@/models/PayrollRecord";
import Project from "@/models/Project";
import User from "@/models/User";

function dateKey(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function monthKey(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}`;
}

function countTrendPipeline(from, to, filter, format, timeZone) {
  return [
    {
      $match: {
        createdAt: { $gte: from, $lt: to },
        ...filter,
      },
    },
    {
      $group: {
        _id: {
          $dateToString: {
            format,
            date: "$createdAt",
            timezone: timeZone,
          },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ];
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "dashboard");
    if (access.response) return access.response;

    const period =
      new URL(request.url).searchParams.get("period") ||
      (access.isAdmin ? "all" : "today");
    const settings = await getSystemSettings();
    const requestUrl = new URL(request.url);
    const dateRange =
      period === "custom"
        ? getDashboardCustomDateRange(
            requestUrl.searchParams.get("from"),
            requestUrl.searchParams.get("to"),
            settings.timeZone
          )
        : getDashboardDateRange(period, settings.timeZone);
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
      period === "all" || period === "quarter" || period === "year"
        ? "month"
        : "day";
    const bucketFormat =
      bucketGranularity === "day" ? "%Y-%m-%d" : "%Y-%m";
    const [
      totalUsers,
      totalEnquiries,
      totalProjects,
      totalCareerApplications,
      totalBlogs,
      totalClients,
      totalEmployees,
      totalDepartments,
      totalAttendanceRecords,
      totalPayrollRecords,
      budgetRows,
      projectCategoryRows,
      userRegistrationsRows,
      inquiryTrendRows,
      careerStatusRows,
      clientHealthRows,
      blogCategoryRows,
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
      canAccess("employee-management")
        ? Employee.countDocuments({ status: { $ne: "inactive" } })
        : null,
      canAccess("employee-management")
        ? Department.countDocuments(createdAtRange)
        : null,
      canAccess("payroll-attendance")
        ? AttendanceRecord.countDocuments({
            date: {
              $gte: dateKey(dateRange.from, dateRange.timeZone),
              $lt: dateKey(dateRange.to, dateRange.timeZone),
            },
          })
        : null,
      canAccess("payroll-attendance")
        ? PayrollRecord.countDocuments({
            payPeriod: {
              $gte: monthKey(dateRange.from, dateRange.timeZone),
              $lte: monthKey(
                new Date(dateRange.to.getTime() - 1),
                dateRange.timeZone
              ),
            },
          })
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
      canAccess("user-management")
        ? User.aggregate(
            countTrendPipeline(
              dateRange.from,
              dateRange.to,
              {},
              bucketFormat,
              dateRange.timeZone
            )
          )
        : [],
      canAccess("inquiries")
        ? Contact.aggregate(
            countTrendPipeline(
              dateRange.from,
              dateRange.to,
              inquiryFilter,
              bucketFormat,
              dateRange.timeZone
            )
          )
        : [],
      canAccess("careers")
        ? CareerApplication.aggregate([
            {
              $match: {
                createdAt: { $gte: dateRange.from, $lt: dateRange.to },
                ...careerFilter,
              },
            },
            {
              $group: {
                _id: { $ifNull: ["$status", "new"] },
                count: { $sum: 1 },
              },
            },
            { $sort: { count: -1, _id: 1 } },
          ])
        : [],
      canAccess("clients")
        ? Client.aggregate([
            {
              $match: {
                createdAt: { $gte: dateRange.from, $lt: dateRange.to },
                ...clientFilter,
              },
            },
            {
              $group: {
                _id: { $ifNull: ["$accountHealth", "Unknown"] },
                count: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
          ])
        : [],
      canAccess("blogs")
        ? Blog.aggregate([
            {
              $match: {
                createdAt: { $gte: dateRange.from, $lt: dateRange.to },
                ...blogFilter,
              },
            },
            {
              $group: {
                _id: { $ifNull: ["$category", "Uncategorized"] },
                count: { $sum: 1 },
              },
            },
            { $sort: { count: -1, _id: 1 } },
            { $limit: 8 },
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
    if (canAccess("employee-management")) {
      totals.totalEmployees = totalEmployees;
      totals.totalDepartments = totalDepartments;
    }
    if (canAccess("payroll-attendance")) {
      totals.totalAttendanceRecords = totalAttendanceRecords;
      totals.totalPayrollRecords = totalPayrollRecords;
    }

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
      timeSeriesGranularity: bucketGranularity,
      ...(canAccess("user-management")
        ? {
            userRegistrationsByPeriod: userRegistrationsRows.map((row) => ({
              key: row._id,
              count: row.count,
            })),
          }
        : {}),
      ...(canAccess("inquiries")
        ? {
            inquiriesByPeriod: inquiryTrendRows.map((row) => ({
              key: row._id,
              count: row.count,
            })),
          }
        : {}),
      ...(canAccess("careers")
        ? {
            careerApplicationsByStatus: careerStatusRows.map((row) => ({
              status: row._id,
              count: row.count,
            })),
          }
        : {}),
      ...(canAccess("clients")
        ? {
            clientsByHealth: clientHealthRows.map((row) => ({
              health: row._id,
              count: row.count,
            })),
          }
        : {}),
      ...(canAccess("blogs")
        ? {
            blogsByCategory: blogCategoryRows.map((row) => ({
              category: row._id,
              count: row.count,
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
