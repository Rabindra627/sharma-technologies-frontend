import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import AttendanceRecord from "@/models/AttendanceRecord";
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

export async function PATCH(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid attendance record ID." },
        { status: 400 }
      );
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Request body must be valid JSON." },
        { status: 400 }
      );
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: "Attendance updates are required." },
        { status: 400 }
      );
    }

    const updates = {};
    if (Object.prototype.hasOwnProperty.call(body, "date")) {
      if (!isValidDate(body.date)) {
        return NextResponse.json(
          { success: false, error: "Choose a valid attendance date." },
          { status: 400 }
        );
      }
      updates.date = body.date;
    }
    if (Object.prototype.hasOwnProperty.call(body, "status")) {
      if (!VALID_STATUSES.includes(body.status)) {
        return NextResponse.json(
          { success: false, error: "Choose a valid attendance status." },
          { status: 400 }
        );
      }
      updates.status = body.status;
    }
    for (const field of ["checkIn", "checkOut", "notes"]) {
      if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
      const value = body[field] ?? "";
      if (typeof value !== "string") {
        return NextResponse.json(
          { success: false, error: `${field} must be text.` },
          { status: 400 }
        );
      }
      if (field !== "notes" && value && !TIME_PATTERN.test(value)) {
        return NextResponse.json(
          { success: false, error: `Enter a valid ${field === "checkIn" ? "check-in" : "check-out"} time.` },
          { status: 400 }
        );
      }
      if (field === "notes" && value.length > 500) {
        return NextResponse.json(
          { success: false, error: "Attendance notes cannot exceed 500 characters." },
          { status: 400 }
        );
      }
      updates[field] = field === "notes" ? value.trim() : value;
    }
    if (!Object.keys(updates).length) {
      return NextResponse.json(
        { success: false, error: "No attendance fields provided." },
        { status: 400 }
      );
    }

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const record = await AttendanceRecord.findByIdAndUpdate(
      { _id: id, organizationId: organization._id },
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    ).populate("employeeId", "employeeCode fullName department");
    if (!record) {
      return NextResponse.json(
        { success: false, error: "Attendance record not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({
      success: true,
      data: record,
      message: "Attendance updated.",
    });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "Attendance is already recorded for this employee and date." },
        { status: 409 }
      );
    }
    console.error("Failed to update attendance record:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update attendance record." },
      { status: 500 }
    );
  }
}
