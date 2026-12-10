import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  createPermanentAttendanceQr,
  getAttendancePolicy,
  issueAttendanceQr,
} from "@/lib/attendance";
import { getUserOrganization } from "@/lib/organizations";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const policy = await getAttendancePolicy(organization._id);
    const { token, expiresAt } = await issueAttendanceQr(
      access.user._id,
      organization._id,
      policy.qrLifetimeSeconds
    );
    const url = new URL("/attendance/check-in", request.url);
    url.searchParams.set("token", token);
    const permanentUrl = new URL("/attendance/check-in", request.url);
    permanentUrl.searchParams.set(
      "token",
      createPermanentAttendanceQr(organization._id)
    );

    return NextResponse.json(
      {
        success: true,
        data: {
          payload: url.toString(),
          permanentPayload: permanentUrl.toString(),
          companyName: organization.name,
          expiresAt,
          lifetimeSeconds: policy.qrLifetimeSeconds,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to issue attendance QR:", error);
    return NextResponse.json(
      { success: false, error: "Failed to issue attendance QR." },
      { status: 500 }
    );
  }
}
