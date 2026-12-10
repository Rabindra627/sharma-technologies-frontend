import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import AttendanceRecord from "@/models/AttendanceRecord";
import Employee from "@/models/Employee";
import { getUserOrganization } from "@/lib/organizations";

const VALID_STATUSES = ["present", "absent", "leave", "half-day", "remote"];
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateAttendance(body, partial = false) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Attendance details are required." };
  }
  const data = {};
  if (!partial || Object.prototype.hasOwnProperty.call(body, "date")) {
    if (!isValidDate(body.date)) return { error: "Choose a valid attendance date." };
    data.date = body.date;
  }
  if (!partial || Object.prototype.hasOwnProperty.call(body, "status")) {
    if (!VALID_STATUSES.includes(body.status)) {
      return { error: "Choose a valid attendance status." };
    }
    data.status = body.status;
  }
  for (const field of ["checkIn", "checkOut", "notes"]) {
    if (partial && !Object.prototype.hasOwnProperty.call(body, field)) continue;
    const value = body[field] ?? "";
    if (typeof value !== "string") {
      return { error: `${field} must be text.` };
    }
    if (field !== "notes" && value && !TIME_PATTERN.test(value)) {
      return { error: `Enter a valid ${field === "checkIn" ? "check-in" : "check-out"} time.` };
    }
    if (field === "notes" && value.length > 500) {
      return { error: "Attendance notes cannot exceed 500 characters." };
    }
    data[field] = field === "notes" ? value.trim() : value;
  }
  return { data };
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");
    const employeeId = searchParams.get("employeeId");
    const includeAnalytics = searchParams.get("includeAnalytics") === "true";
    if (date && !isValidDate(date)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid attendance date." },
        { status: 400 }
      );
    }
    if (employeeId && !mongoose.Types.ObjectId.isValid(employeeId)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid employee." },
        { status: 400 }
      );
    }

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const filter = {
      organizationId: organization._id,
      ...(date ? { date } : {}),
      ...(employeeId ? { employeeId: new mongoose.Types.ObjectId(employeeId) } : {}),
    };
    const recordsQuery = AttendanceRecord.find(filter)
      .populate("employeeId", "employeeCode fullName department")
      .sort({ date: -1, createdAt: -1 })
      .lean();
    if (!includeAnalytics) {
      return NextResponse.json({ success: true, data: await recordsQuery });
    }

    const [records, groupedCounts] = await Promise.all([
      recordsQuery,
      AttendanceRecord.aggregate([
        { $match: filter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);
    const countByStatus = Object.fromEntries(
      groupedCounts.map(({ _id, count }) => [_id, count])
    );
    const analytics = {
      total: groupedCounts.reduce((total, { count }) => total + count, 0),
      present: countByStatus.present || 0,
      absent: countByStatus.absent || 0,
      leave: countByStatus.leave || 0,
      halfDay: countByStatus["half-day"] || 0,
      remote: countByStatus.remote || 0,
    };
    return NextResponse.json({ success: true, data: records, analytics });
  } catch (error) {
    console.error("Failed to load attendance records:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load attendance records." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Request body must be valid JSON." },
        { status: 400 }
      );
    }
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      !mongoose.Types.ObjectId.isValid(body.employeeId)
    ) {
      return NextResponse.json(
        { success: false, error: "Choose a valid employee." },
        { status: 400 }
      );
    }
    const validation = validateAttendance(body);
    if (validation.error) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const employee = await Employee.findOne({
      _id: body.employeeId,
      organizationId: organization._id,
    }).select("_id");
    if (!employee) {
      return NextResponse.json(
        { success: false, error: "Employee not found." },
        { status: 404 }
      );
    }
    const record = await AttendanceRecord.create({
      organizationId: organization._id,
      employeeId: employee._id,
      ...validation.data,
    });
    await record.populate("employeeId", "employeeCode fullName department");
    return NextResponse.json(
      { success: true, data: record, message: "Attendance recorded." },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "Attendance is already recorded for this employee and date." },
        { status: 409 }
      );
    }
    console.error("Failed to create attendance record:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create attendance record." },
      { status: 500 }
    );
  }
}
