import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import AttendanceRecord from "@/models/AttendanceRecord";
import Employee from "@/models/Employee";
import { getUserOrganization } from "@/lib/organizations";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 500;

function isValidDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;

    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const department = searchParams.get("department")?.trim() || "";
    const search = searchParams.get("search")?.trim() || "";
    const page = Number(searchParams.get("page") || 1);
    const pageSize = Number(searchParams.get("pageSize") || DEFAULT_PAGE_SIZE);

    if (!isValidDate(from) || !isValidDate(to) || from > to) {
      return NextResponse.json(
        { success: false, error: "Choose a valid start and end date." },
        { status: 400 }
      );
    }
    if (department.length > 100 || search.length > 100) {
      return NextResponse.json(
        { success: false, error: "Department and employee search must be 100 characters or fewer." },
        { status: 400 }
      );
    }
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > MAX_PAGE_SIZE
    ) {
      return NextResponse.json(
        { success: false, error: "Choose a valid attendance log page." },
        { status: 400 }
      );
    }

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const employeeFilter = { organizationId: organization._id };
    if (department) employeeFilter.department = department;
    if (search) {
      const expression = new RegExp(escapeRegex(search), "i");
      employeeFilter.$or = [
        { fullName: expression },
        { employeeCode: expression },
      ];
    }

    const filter = {
      organizationId: organization._id,
      date: { $gte: from, $lte: to },
    };
    if (department || search) {
      const matchingEmployees = await Employee.find(employeeFilter)
        .select("_id")
        .lean();
      filter.employeeId = { $in: matchingEmployees.map(({ _id }) => _id) };
    }

    const [totalRecords, records] = await Promise.all([
      AttendanceRecord.countDocuments(filter),
      AttendanceRecord.find(filter)
        .populate("employeeId", "employeeCode fullName department")
        .sort({ date: -1, createdAt: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: records,
        pagination: {
          page,
          pageSize,
          totalRecords,
          totalPages: Math.ceil(totalRecords / pageSize),
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load attendance logs:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load attendance logs." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
