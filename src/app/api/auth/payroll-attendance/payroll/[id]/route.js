import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  canManagePayrollFinance,
  canManagePayrollHR,
  canViewPayroll,
  payrollRoleResponse,
} from "@/lib/payrollAuth";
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
    if (!canViewPayroll(access)) return payrollRoleResponse();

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
    const expectedStatus = payroll.status;
    const updates = {};
    if (typeof body.status === "string") {
      if (body.status === "pending-review") {
        if (!canManagePayrollHR(access)) return payrollRoleResponse();
        if (!["draft", "needs-correction"].includes(payroll.status)) {
          return NextResponse.json(
            { success: false, error: "Only draft payroll can be submitted for finance review." },
            { status: 409 }
          );
        }
        updates.status = "pending-review";
        updates.submittedAt = new Date();
        updates.submittedBy = access.user._id;
        updates.reviewNote = "";
      } else if (body.status === "needs-correction") {
        if (!canManagePayrollFinance(access)) return payrollRoleResponse();
        if (payroll.status !== "pending-review") {
          return NextResponse.json(
            { success: false, error: "Only payroll awaiting review can be returned for correction." },
            { status: 409 }
          );
        }
        const note = typeof body.note === "string" ? body.note.trim() : "";
        if (!note || note.length > 500) {
          return NextResponse.json(
            { success: false, error: "Enter a correction note of up to 500 characters." },
            { status: 400 }
          );
        }
        updates.status = "needs-correction";
        updates.reviewNote = note;
      } else if (body.status === "approved") {
        if (!canManagePayrollFinance(access)) return payrollRoleResponse();
        if (payroll.status !== "pending-review") {
          return NextResponse.json(
            { success: false, error: "Only payroll awaiting review can be approved." },
            { status: 409 }
          );
        }
        updates.status = "approved";
        updates.approvedAt = new Date();
        updates.approvedBy = access.user._id;
        updates.reviewNote = "";
      } else if (body.status === "paid") {
        if (!canManagePayrollFinance(access)) return payrollRoleResponse();
        if (payroll.status !== "approved") {
          return NextResponse.json(
            { success: false, error: "Only approved payroll can be marked as paid." },
            { status: 409 }
          );
        }
        updates.status = "paid";
        updates.paidAt = new Date();
      } else {
        return NextResponse.json(
          { success: false, error: "Choose a valid payroll workflow action." },
          { status: 400 }
        );
      }
    } else {
      if (!canManagePayrollHR(access)) return payrollRoleResponse();
      if (!["draft", "needs-correction"].includes(payroll.status)) {
        return NextResponse.json(
          { success: false, error: "Only draft payroll can be edited." },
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
      updates.grossAmount = grossAmount;
      updates.deductions = deductions;
      updates.netAmount = netAmount;
      updates.source = "manual";
    }
    const updatedPayroll = await PayrollRecord.findOneAndUpdate(
      {
        _id: payroll._id,
        organizationId: organization._id,
        status: expectedStatus,
      },
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );
    if (!updatedPayroll) {
      return NextResponse.json(
        {
          success: false,
          error: "Payroll could not be updated because its status changed. Refresh and retry.",
        },
        { status: 409 }
      );
    }
    await updatedPayroll.populate("employeeId", "employeeCode fullName department");
    return NextResponse.json({
      success: true,
      data: updatedPayroll,
      message:
        updatedPayroll.status === "pending-review"
          ? "Payroll submitted for Finance review."
          : updatedPayroll.status === "needs-correction"
            ? "Payroll returned to HR for correction."
            : updatedPayroll.status === "approved"
              ? "Payroll approved."
              : updatedPayroll.status === "paid"
                ? "Payroll marked as paid."
                : "Payroll updated.",
    });
  } catch (error) {
    console.error("Failed to update payroll record:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update payroll record." },
      { status: 500 }
    );
  }
}
