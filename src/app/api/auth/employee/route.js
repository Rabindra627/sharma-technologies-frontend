import { NextResponse } from "next/server";
import { getAttendancePolicy } from "@/lib/attendance";
import { connectDB } from "@/lib/mongodb";
import { getEmployeeSelfServiceContext } from "@/lib/employeeSelfService";

export async function GET(request) {
  try {
    await connectDB();
    const result = await getEmployeeSelfServiceContext(request);
    if (result.response) return result.response;

    const { employee, organization } = result;
    const attendancePolicy = await getAttendancePolicy(organization._id);
    return NextResponse.json(
      {
        success: true,
        data: {
          employeeCode: employee.employeeCode,
          fullName: employee.fullName,
          email: employee.email,
          phone: employee.phone || "",
          department: employee.department,
          jobTitle: employee.jobTitle,
          hireDate: employee.hireDate,
          status: employee.status,
          organization: organization.name,
          attendanceLocationRequired: attendancePolicy.locationRequired,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load employee self-service profile:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load your employee profile." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
