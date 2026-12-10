import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import PayrollRecord from "@/models/PayrollRecord";
import { getUserOrganization } from "@/lib/organizations";

function parseAmount(value) {
  const amount = typeof value === "number" || typeof value === "string"
    ? Number(value)
    : Number.NaN;
  if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) {
    return null;
  }
  return Math.round(amount * 100) / 100;
}

export async function PATCH(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid payroll record ID." },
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
        { success: false, error: "Payroll updates are required." },
        { status: 400 }
      );
    }

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const payroll = await PayrollRecord.findOne({
      _id: id,
      organizationId: organization._id,
    });
    if (!payroll) {
      return NextResponse.json(
        { success: false, error: "Payroll record not found." },
        { status: 404 }
      );
    }
    if (body.status === "paid") {
      if (payroll.status === "paid") {
        return NextResponse.json(
          { success: false, error: "This payroll record is already paid." },
          { status: 409 }
        );
      }
      payroll.status = "paid";
      payroll.paidAt = new Date();
    } else {
      if (payroll.status === "paid") {
        return NextResponse.json(
          { success: false, error: "Paid payroll records cannot be edited." },
          { status: 409 }
        );
      }
      const hasGross = Object.prototype.hasOwnProperty.call(body, "grossAmount");
      const hasDeductions = Object.prototype.hasOwnProperty.call(body, "deductions");
      if (!hasGross && !hasDeductions) {
        return NextResponse.json(
          { success: false, error: "Provide payroll amounts or mark the record as paid." },
          { status: 400 }
        );
      }
      const grossAmount = hasGross ? parseAmount(body.grossAmount) : payroll.grossAmount;
      const deductions = hasDeductions ? parseAmount(body.deductions) : payroll.deductions;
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
      payroll.grossAmount = grossAmount;
      payroll.deductions = deductions;
      payroll.netAmount = netAmount;
    }
    await payroll.save();
    await payroll.populate("employeeId", "employeeCode fullName department");
    return NextResponse.json({
      success: true,
      data: payroll,
      message: payroll.status === "paid" ? "Payroll marked as paid." : "Payroll updated.",
    });
  } catch (error) {
    console.error("Failed to update payroll record:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update payroll record." },
      { status: 500 }
    );
  }
}
