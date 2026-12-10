import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import Employee from "@/models/Employee";
import PayrollRecord from "@/models/PayrollRecord";
import { getUserOrganization } from "@/lib/organizations";

const PAY_PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

function parseAmount(value) {
  const amount = typeof value === "number" || typeof value === "string"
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

    const { searchParams } = new URL(request.url);
    const payPeriod = searchParams.get("period");
    const employeeId = searchParams.get("employeeId");
    const includeAnalytics = searchParams.get("includeAnalytics") === "true";
    if (payPeriod && !PAY_PERIOD_PATTERN.test(payPeriod)) {
      return NextResponse.json(
        { success: false, error: "Choose a valid payroll period." },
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
      ...(payPeriod ? { payPeriod } : {}),
      ...(employeeId ? { employeeId: new mongoose.Types.ObjectId(employeeId) } : {}),
    };
    const payrollQuery = PayrollRecord.find(filter)
      .populate("employeeId", "employeeCode fullName department")
      .sort({ payPeriod: -1, createdAt: -1 })
      .lean();
    if (!includeAnalytics) {
      return NextResponse.json({ success: true, data: await payrollQuery });
    }

    const [payroll, summary] = await Promise.all([
      payrollQuery,
      PayrollRecord.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            draft: { $sum: { $cond: [{ $eq: ["$status", "draft"] }, 1, 0] } },
            paid: { $sum: { $cond: [{ $eq: ["$status", "paid"] }, 1, 0] } },
            netAmount: { $sum: "$netAmount" },
          },
        },
      ]),
    ]);
    const analytics = {
      total: summary[0]?.total || 0,
      draft: summary[0]?.draft || 0,
      paid: summary[0]?.paid || 0,
      netAmount: summary[0]?.netAmount || 0,
    };
    return NextResponse.json({ success: true, data: payroll, analytics });
  } catch (error) {
    console.error("Failed to load payroll records:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load payroll records." },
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
      !mongoose.Types.ObjectId.isValid(body.employeeId) ||
      typeof body.payPeriod !== "string" ||
      !PAY_PERIOD_PATTERN.test(body.payPeriod)
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid employee and payroll period." },
        { status: 400 }
      );
    }
    const grossAmount = parseAmount(body.grossAmount);
    const deductions = parseAmount(body.deductions ?? 0);
    if (grossAmount === null || deductions === null) {
      return NextResponse.json(
        { success: false, error: "Payroll amounts must be valid non-negative numbers." },
        { status: 400 }
      );
    }
    const netAmount = Math.round((grossAmount - deductions) * 100) / 100;
    if (netAmount < 0) {
      return NextResponse.json(
        { success: false, error: "Deductions cannot exceed gross pay." },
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
    const payroll = await PayrollRecord.create({
      organizationId: organization._id,
      employeeId: employee._id,
      payPeriod: body.payPeriod,
      grossAmount,
      deductions,
      netAmount,
    });
    await payroll.populate("employeeId", "employeeCode fullName department");
    return NextResponse.json(
      { success: true, data: payroll, message: "Payroll record created." },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "A payroll record already exists for this employee and period." },
        { status: 409 }
      );
    }
    console.error("Failed to create payroll record:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create payroll record." },
      { status: 500 }
    );
  }
}
