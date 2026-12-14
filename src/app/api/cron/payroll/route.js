import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { generatePayrollForOrganization } from "@/lib/payrollGeneration";
import Organization from "@/models/Organization";

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { success: false, error: "Payroll scheduler is not configured." },
      { status: 503 }
    );
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json(
      { success: false, error: "Unauthorized." },
      { status: 401 }
    );
  }

  try {
    await connectDB();
    const organizations = await Organization.find({ active: { $ne: false } })
      .select("_id")
      .lean();
    const results = [];
    const failures = [];
    for (const organization of organizations) {
      try {
        results.push({
          organizationId: String(organization._id),
          ...(await generatePayrollForOrganization(organization._id)),
        });
      } catch (error) {
        console.error(
          `Scheduled payroll generation failed for organization ${organization._id}:`,
          error
        );
        failures.push(String(organization._id));
      }
    }
    if (failures.length) {
      return NextResponse.json(
        {
          success: false,
          error: "Scheduled payroll generation failed for one or more organizations.",
          data: results,
          failedOrganizationIds: failures,
        },
        { status: 500 }
      );
    }
    return NextResponse.json({ success: true, data: results });
  } catch (error) {
    console.error("Scheduled payroll generation failed:", error);
    return NextResponse.json(
      { success: false, error: "Scheduled payroll generation failed." },
      { status: 500 }
    );
  }
}
