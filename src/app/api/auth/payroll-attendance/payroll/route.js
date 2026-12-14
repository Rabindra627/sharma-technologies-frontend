import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  canManagePayrollHR,
  canViewPayroll,
  payrollRoleResponse,
} from "@/lib/payrollAuth";
import Employee from "@/models/Employee";
import PayrollRecord from "@/models/PayrollRecord";
import { getUserOrganization } from "@/lib/organizations";

const PAY_PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCIES = ["USD", "EUR", "GBP", "NPR"];

function parseDateFilter(value, fieldName) {
  if (!value) return null;
  if (!DATE_PATTERN.test(value)) {
    return { error: `${fieldName} must be a valid date.` };
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return { error: `${fieldName} must be a valid date.` };
  }
  return { date };
}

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
    if (!canViewPayroll(access)) return payrollRoleResponse();

    const { searchParams } = new URL(request.url);
    const payPeriod = searchParams.get("period");
    const employeeId = searchParams.get("employeeId");
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");
    const payrollCurrency = searchParams.get("currency");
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
    if (payrollCurrency && !CURRENCIES.includes(payrollCurrency)) {
      return NextResponse.json(
        { success: false, error: "Choose a supported payroll currency." },
        { status: 400 }
      );
    }
    const parsedDateFrom = parseDateFilter(dateFrom, "Created from");
    const parsedDateTo = parseDateFilter(dateTo, "Created to");
    if (parsedDateFrom?.error || parsedDateTo?.error) {
      return NextResponse.json(
        { success: false, error: parsedDateFrom?.error || parsedDateTo?.error },
        { status: 400 }
      );
    }
    if (
      parsedDateFrom?.date &&
      parsedDateTo?.date &&
      parsedDateFrom.date > parsedDateTo.date
    ) {
      return NextResponse.json(
        { success: false, error: "Created from must be on or before created to." },
        { status: 400 }
      );
    }

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const createdAt = {};
    if (parsedDateFrom?.date) createdAt.$gte = parsedDateFrom.date;
    if (parsedDateTo?.date) {
      const endExclusive = new Date(parsedDateTo.date);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
      createdAt.$lt = endExclusive;
    }
    const filter = {
      organizationId: organization._id,
      ...(payPeriod ? { payPeriod } : {}),
      ...(employeeId ? { employeeId: new mongoose.Types.ObjectId(employeeId) } : {}),
      ...(Object.keys(createdAt).length ? { createdAt } : {}),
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
            pendingReview: {
              $sum: { $cond: [{ $eq: ["$status", "pending-review"] }, 1, 0] },
            },
            needsCorrection: {
              $sum: { $cond: [{ $eq: ["$status", "needs-correction"] }, 1, 0] },
            },
            approved: {
              $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] },
            },
            paid: { $sum: { $cond: [{ $eq: ["$status", "paid"] }, 1, 0] } },
            netAmount: {
              $sum: {
                $cond: [
                  {
                    $or: [
                      { $eq: ["$currency", payrollCurrency || "USD"] },
                      { $eq: [{ $type: "$currency" }, "missing"] },
                    ],
                  },
                  "$netAmount",
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);
    const analytics = {
      total: summary[0]?.total || 0,
      draft: summary[0]?.draft || 0,
      pendingReview: summary[0]?.pendingReview || 0,
      needsCorrection: summary[0]?.needsCorrection || 0,
      approved: summary[0]?.approved || 0,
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
    if (body.currency !== undefined && !CURRENCIES.includes(body.currency)) {
      return NextResponse.json(
        { success: false, error: "Choose a supported payroll currency." },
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
      currency: body.currency || "USD",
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
