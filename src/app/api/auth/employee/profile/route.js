import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getEmployeeSelfServiceContext } from "@/lib/employeeSelfService";
import Employee from "@/models/Employee";
import User from "@/models/User";

export async function PATCH(request) {
  try {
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
      Object.keys(body).some((key) => !["fullName", "phone"].includes(key))
    ) {
      return NextResponse.json(
        { success: false, error: "Only your name and phone number can be updated." },
        { status: 400 }
      );
    }

    if (
      (body.fullName !== undefined && typeof body.fullName !== "string") ||
      (body.phone !== undefined && typeof body.phone !== "string")
    ) {
      return NextResponse.json(
        { success: false, error: "Name and phone number must be text." },
        { status: 400 }
      );
    }
    const fullName = body.fullName?.trim();
    const phone = body.phone?.trim();
    if (
      (fullName !== undefined &&
        (typeof fullName !== "string" || !fullName || fullName.length > 120)) ||
      (phone !== undefined &&
        (typeof phone !== "string" || phone.length > 30)) ||
      (fullName === undefined && phone === undefined)
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid name and phone number." },
        { status: 400 }
      );
    }

    await connectDB();
    const result = await getEmployeeSelfServiceContext(request);
    if (result.response) return result.response;
    const updates = {};
    if (fullName !== undefined) updates.fullName = fullName;
    if (phone !== undefined) updates.phone = phone;

    const employee = await Employee.findOneAndUpdate(
      { _id: result.employee._id, organizationId: result.organization._id },
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );
    if (!employee) {
      return NextResponse.json(
        { success: false, error: "Employee profile not found." },
        { status: 404 }
      );
    }

    if (result.employee.userId) {
      const userUpdates = {};
      if (fullName !== undefined) userUpdates.name = fullName;
      if (phone !== undefined) userUpdates.phone = phone;
      await User.findByIdAndUpdate(result.employee.userId, {
        $set: userUpdates,
      });
    }
    return NextResponse.json({
      success: true,
      data: { fullName: employee.fullName, phone: employee.phone || "" },
    });
  } catch (error) {
    console.error("Failed to update employee self-service profile:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update your profile." },
      { status: 500 }
    );
  }
}
