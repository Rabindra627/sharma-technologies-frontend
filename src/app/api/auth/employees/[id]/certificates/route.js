import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import Employee from "@/models/Employee";
import { getUserOrganization } from "@/lib/organizations";

export async function POST(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "employee-management");
    if (access.response) return access.response;
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid employee ID." },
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
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      typeof body.title !== "string" ||
      typeof body.issuer !== "string" ||
      (body.description !== undefined && typeof body.description !== "string")
    ) {
      return NextResponse.json(
        { success: false, error: "Enter valid certificate details." },
        { status: 400 }
      );
    }
    const title = body.title.trim();
    const issuer = body.issuer.trim();
    const description = body.description?.trim() || "";
    const issuedAt = body?.issuedAt;
    if (
      !title ||
      title.length > 160 ||
      !issuer ||
      issuer.length > 120 ||
      description.length > 500 ||
      typeof issuedAt !== "string" ||
      Number.isNaN(Date.parse(issuedAt))
    ) {
      return NextResponse.json(
        { success: false, error: "Enter valid certificate details." },
        { status: 400 }
      );
    }
    const fileUrl = body.fileUrl || "";
    let hasHttpsFileUrl = !fileUrl;
    if (typeof fileUrl === "string" && fileUrl.length <= 2048 && fileUrl) {
      try {
        hasHttpsFileUrl = new URL(fileUrl).protocol === "https:";
      } catch {
        hasHttpsFileUrl = false;
      }
    }
    if (!hasHttpsFileUrl) {
      return NextResponse.json(
        { success: false, error: "Certificate file links must use HTTPS." },
        { status: 400 }
      );
    }
    await connectDB();
    const organization = await getUserOrganization(access.user);
    const employee = await Employee.findOneAndUpdate(
      { _id: id, organizationId: organization._id },
      {
        $push: {
          certificates: {
            title,
            issuer,
            description,
            issuedAt: new Date(issuedAt),
            fileUrl,
            awardedBy: access.user._id,
          },
        },
      },
      { returnDocument: "after", runValidators: true }
    ).select("+certificates");
    if (!employee) {
      return NextResponse.json(
        { success: false, error: "Employee not found." },
        { status: 404 }
      );
    }
    const certificate = employee.certificates.at(-1);
    return NextResponse.json(
      {
        success: true,
        data: {
          id: String(certificate._id),
          title: certificate.title,
          issuer: certificate.issuer,
          issuedAt: certificate.issuedAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to award employee certificate:", error);
    return NextResponse.json(
      { success: false, error: "Unable to award certificate." },
      { status: 500 }
    );
  }
}
