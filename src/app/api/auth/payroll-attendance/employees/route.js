import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import Employee from "@/models/Employee";

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;

    await connectDB();
    const employees = await Employee.find()
      .select("_id employeeCode fullName department status")
      .sort({ fullName: 1 })
      .lean();
    return NextResponse.json({ success: true, data: employees });
  } catch (error) {
    console.error("Failed to load payroll employee options:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load employees." },
      { status: 500 }
    );
  }
}
