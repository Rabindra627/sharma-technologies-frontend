import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getEmployeeSelfServiceContext } from "@/lib/employeeSelfService";

export async function GET(request) {
  try {
    await connectDB();
    const result = await getEmployeeSelfServiceContext(request, "+certificates");
    if (result.response) return result.response;
    const certificates = (result.employee.certificates || [])
      .slice()
      .sort((a, b) => b.issuedAt - a.issuedAt)
      .map((certificate) => ({
        id: String(certificate._id),
        title: certificate.title,
        issuer: certificate.issuer,
        description: certificate.description,
        issuedAt: certificate.issuedAt,
        fileUrl: certificate.fileUrl,
      }));
    return NextResponse.json(
      { success: true, data: certificates },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load employee certificates:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load your certificates." },
      { status: 500 }
    );
  }
}
