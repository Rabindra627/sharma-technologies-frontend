import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  canManagePayrollHR,
  payrollRoleResponse,
} from "@/lib/payrollAuth";
import { generatePayrollForOrganization } from "@/lib/payrollGeneration";
import { getUserOrganization } from "@/lib/organizations";

export async function POST(request) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;
    if (!canManagePayrollHR(access)) return payrollRoleResponse();

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const result = await generatePayrollForOrganization(organization._id);
    if (!result.due) {
      return NextResponse.json(
        {
          success: false,
          error: "Automatic payroll calculation starts on the 21st of each month.",
          data: result,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result,
      message: "Attendance-based payroll drafts generated.",
    });
  } catch (error) {
    console.error("Failed to generate attendance-based payroll:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate payroll drafts." },
      { status: 500 }
    );
  }
}
