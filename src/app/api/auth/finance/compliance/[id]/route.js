import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { writeFinanceAuditLog } from "@/lib/financeAccounting";
import FinanceComplianceTask from "@/models/FinanceComplianceTask";

export async function PATCH(request, { params }) {
  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { success: false, error: "Choose a valid compliance task." },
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
    if (!["pending", "filed", "paid"].includes(body?.status)) {
      return NextResponse.json(
        { success: false, error: "Choose pending, filed, or paid status." },
        { status: 422 }
      );
    }

    await connectDB();
    const task = await FinanceComplianceTask.findById(id);
    if (!task) {
      return NextResponse.json(
        { success: false, error: "Compliance task not found." },
        { status: 404 }
      );
    }
    task.status = body.status;
    task.completedBy = body.status === "pending" ? null : access.user._id;
    task.completedAt = body.status === "pending" ? null : new Date();
    if (typeof body.reference === "string") {
      task.reference = body.reference.trim().slice(0, 120);
    }
    await task.save();
    await writeFinanceAuditLog(access, {
      action: `compliance-task.${body.status}`,
      entityType: "FinanceComplianceTask",
      entityId: task._id,
      country: task.country,
      details: { category: task.category, dueDate: task.dueDate },
    });
    return NextResponse.json({ success: true, data: task });
  } catch (error) {
    console.error("Failed to update compliance task:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update compliance task." },
      { status: 500 }
    );
  }
}
