import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getEmployeeSelfServiceContext } from "@/lib/employeeSelfService";
import EmployeeLeaveRequest from "@/models/EmployeeLeaveRequest";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function GET(request) {
  try {
    await connectDB();
    const result = await getEmployeeSelfServiceContext(request);
    if (result.response) return result.response;
    const requests = await EmployeeLeaveRequest.find({
      employeeId: result.employee._id,
      organizationId: result.organization._id,
    })
      .select("startDate endDate reason status reviewNote createdAt reviewedAt")
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json(
      { success: true, data: requests },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load employee leave requests:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load your leave requests." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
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
      !isValidDate(body.startDate) ||
      !isValidDate(body.endDate) ||
      body.endDate < body.startDate ||
      typeof body.reason !== "string" ||
      body.reason.trim().length < 3 ||
      body.reason.trim().length > 1000
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Enter valid leave dates and a reason between 3 and 1000 characters.",
        },
        { status: 400 }
      );
    }
    await connectDB();
    const result = await getEmployeeSelfServiceContext(request);
    if (result.response) return result.response;
    const overlapping = await EmployeeLeaveRequest.exists({
      employeeId: result.employee._id,
      organizationId: result.organization._id,
      status: { $in: ["pending", "approved"] },
      startDate: { $lte: body.endDate },
      endDate: { $gte: body.startDate },
    });
    if (overlapping) {
      return NextResponse.json(
        {
          success: false,
          error: "You already have a pending or approved request for these dates.",
        },
        { status: 409 }
      );
    }
    const leaveRequest = await EmployeeLeaveRequest.create({
      organizationId: result.organization._id,
      employeeId: result.employee._id,
      startDate: body.startDate,
      endDate: body.endDate,
      reason: body.reason.trim(),
    });
    return NextResponse.json(
      { success: true, data: leaveRequest },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to submit employee leave request:", error);
    return NextResponse.json(
      { success: false, error: "Unable to submit your leave request." },
      { status: 500 }
    );
  }
}
