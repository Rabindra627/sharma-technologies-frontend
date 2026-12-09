import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { writeFinanceAuditLog } from "@/lib/financeAccounting";
import FinanceBankTransaction from "@/models/FinanceBankTransaction";

export async function PATCH(request, { params }) {
  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { success: false, error: "Choose a valid bank transaction." },
      { status: 400 }
    );
  }

  try {
    const access = await requireDashboardModule(request, "finance-management");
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
    if (!["reconciled", "unreconciled"].includes(body?.status)) {
      return NextResponse.json(
        { success: false, error: "Choose reconciled or unreconciled status." },
        { status: 422 }
      );
    }

    await connectDB();
    const transaction = await FinanceBankTransaction.findById(id);
    if (!transaction) {
      return NextResponse.json(
        { success: false, error: "Bank transaction not found." },
        { status: 404 }
      );
    }
    transaction.status = body.status;
    transaction.reconciledAt = body.status === "reconciled" ? new Date() : null;
    transaction.reconciledBy = body.status === "reconciled" ? access.user._id : null;
    await transaction.save();
    await writeFinanceAuditLog(access, {
      action: `bank-transaction.${body.status}`,
      entityType: "FinanceBankTransaction",
      entityId: transaction._id,
      country: transaction.country,
      details: { reference: transaction.reference, amount: transaction.amount },
    });
    return NextResponse.json({ success: true, data: transaction });
  } catch (error) {
    console.error("Failed to reconcile bank transaction:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update reconciliation status." },
      { status: 500 }
    );
  }
}
