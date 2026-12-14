import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  canManagePayrollHR,
  canViewPayroll,
  payrollRoleResponse,
} from "@/lib/payrollAuth";
import Employee from "@/models/Employee";
import EmployeeCompensation from "@/models/EmployeeCompensation";
import { getUserOrganization } from "@/lib/organizations";

const PAY_PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const CURRENCIES = ["USD", "EUR", "GBP", "NPR"];

function parseAmount(value) {
  const amount =
    typeof value === "number" || typeof value === "string"
      ? Number(value)
      : Number.NaN;
  if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) {
    return null;
  }
  return Math.round(amount * 100) / 100;
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;
    if (!canViewPayroll(access)) return payrollRoleResponse();

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const data = await EmployeeCompensation.find({
      organizationId: organization._id,
    })
      .populate("employeeId", "employeeCode fullName department status")
      .sort({ effectiveFrom: -1, createdAt: -1 })
      .lean();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Failed to load employee compensation:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load employee salaries." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;
    if (!canManagePayrollHR(access)) return payrollRoleResponse();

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
      !mongoose.Types.ObjectId.isValid(body.employeeId) ||
      typeof body.effectiveFrom !== "string" ||
      !PAY_PERIOD_PATTERN.test(body.effectiveFrom)
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid employee, salary, and effective month." },
        { status: 400 }
      );
    }
    const monthlySalary = parseAmount(body.monthlySalary);
    if (monthlySalary === null) {
      return NextResponse.json(
        { success: false, error: "Monthly salary must be a valid non-negative amount." },
        { status: 400 }
      );
    }
    if (body.currency !== undefined && !CURRENCIES.includes(body.currency)) {
      return NextResponse.json(
        { success: false, error: "Choose a supported payroll currency." },
        { status: 400 }
      );
    }

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const employee = await Employee.findOne({
      _id: body.employeeId,
      organizationId: organization._id,
    })
      .select("_id")
      .lean();
    if (!employee) {
      return NextResponse.json(
        { success: false, error: "Employee not found." },
        { status: 404 }
      );
    }

    const compensation = await EmployeeCompensation.findOneAndUpdate(
      {
        organizationId: organization._id,
        employeeId: employee._id,
        effectiveFrom: body.effectiveFrom,
      },
      {
        $set: {
          monthlySalary,
          currency: body.currency || "USD",
          updatedBy: access.user._id,
        },
        $setOnInsert: { createdBy: access.user._id },
      },
      { upsert: true, returnDocument: "after", runValidators: true }
    ).populate("employeeId", "employeeCode fullName department status");

    return NextResponse.json({
      success: true,
      data: compensation,
      message: "Employee salary saved.",
    });
  } catch (error) {
    console.error("Failed to save employee compensation:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save employee salary." },
      { status: 500 }
    );
  }
}
