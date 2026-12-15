import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getEmployeeSelfServiceContext } from "@/lib/employeeSelfService";
import PayrollRecord from "@/models/PayrollRecord";

export async function GET(request) {
  try {
    await connectDB();
    const result = await getEmployeeSelfServiceContext(request);
    if (result.response) return result.response;

    const payroll = await PayrollRecord.find({
      employeeId: result.employee._id,
      organizationId: result.organization._id,
      status: { $in: ["approved", "paid"] },
    })
      .select("payPeriod grossAmount deductions netAmount currency status paidAt")
      .sort({ payPeriod: -1 })
      .lean();

    return NextResponse.json(
      { success: true, data: payroll },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load employee payslips:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load your payslips." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
