import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import Department from "@/models/Department";
import Employee from "@/models/Employee";
import User from "@/models/User";
import { getUserOrganization } from "@/lib/organizations";

const VALID_STATUSES = ["active", "on-leave", "inactive"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEXT_FIELDS = ["employeeCode", "fullName", "email", "phone", "department", "jobTitle"];
const MAX_LENGTHS = {
  employeeCode: 30,
  fullName: 120,
  email: 254,
  department: 100,
  jobTitle: 100,
};

function isValidDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`));
}

export async function PATCH(request, { params }) {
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
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: "Employee updates are required." },
        { status: 400 }
      );
    }

    const updates = {};
    for (const field of TEXT_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
      if (typeof body[field] !== "string") {
        return NextResponse.json(
          { success: false, error: `${field} must be text.` },
          { status: 400 }
        );
      }
      updates[field] = body[field].trim();
    }
    for (const field of ["employeeCode", "fullName", "department", "jobTitle"]) {
      if (Object.prototype.hasOwnProperty.call(updates, field) && !updates[field]) {
        return NextResponse.json(
          { success: false, error: `${field} is required.` },
          { status: 400 }
        );
      }
    }
    for (const [field, maxLength] of Object.entries(MAX_LENGTHS)) {
      if (updates[field]?.length > maxLength) {
        return NextResponse.json(
          { success: false, error: `${field} cannot exceed ${maxLength} characters.` },
          { status: 400 }
        );
      }
    }
    if (
      Object.prototype.hasOwnProperty.call(updates, "email") &&
      (!updates.email || !EMAIL_PATTERN.test(updates.email))
    ) {
      return NextResponse.json(
        { success: false, error: "Enter a valid employee email address." },
        { status: 400 }
      );
    }
    if (
      Object.prototype.hasOwnProperty.call(updates, "phone") &&
      updates.phone.length > 30
    ) {
      return NextResponse.json(
        { success: false, error: "Phone number cannot exceed 30 characters." },
        { status: 400 }
      );
    }
    if (Object.prototype.hasOwnProperty.call(body, "hireDate")) {
      if (!isValidDate(body.hireDate)) {
        return NextResponse.json(
          { success: false, error: "Enter a valid hire date." },
          { status: 400 }
        );
      }
      updates.hireDate = new Date(`${body.hireDate}T00:00:00.000Z`);
    }
    if (Object.prototype.hasOwnProperty.call(body, "status")) {
      if (!VALID_STATUSES.includes(body.status)) {
        return NextResponse.json(
          { success: false, error: "Choose a valid employee status." },
          { status: 400 }
        );
      }
      updates.status = body.status;
    }
    if (!Object.keys(updates).length) {
      return NextResponse.json(
        { success: false, error: "No employee fields provided." },
        { status: 400 }
      );
    }

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const existingEmployee = await Employee.findOne({
      _id: id,
      organizationId: organization._id,
    }).select("department");
    if (!existingEmployee) {
      return NextResponse.json(
        { success: false, error: "Employee not found." },
        { status: 404 }
      );
    }
    if (Object.prototype.hasOwnProperty.call(updates, "department")) {
      const activeDepartment = await Department.findOne({
        nameKey: updates.department.toLocaleLowerCase("en-US"),
        status: "active",
      }).select("_id");
      if (!activeDepartment) {
        const isKeepingExistingDepartment =
          existingEmployee?.department?.toLocaleLowerCase("en-US") ===
          updates.department.toLocaleLowerCase("en-US");
        if (!isKeepingExistingDepartment) {
          return NextResponse.json(
            {
              success: false,
              error: "Select an active department from the department directory.",
            },
            { status: 400 }
          );
        }
      }
    }
    if (Object.prototype.hasOwnProperty.call(updates, "email")) {
      const user = await User.findOne({ email: updates.email })
        .select("_id")
        .lean();
      if (
        user &&
        !(await User.exists({
          _id: user._id,
          organizationId: organization._id,
        }))
      ) {
        return NextResponse.json(
          { success: false, error: "This employee account belongs to another company." },
          { status: 409 }
        );
      }
      updates.userId = user?._id || null;
    }
    const employee = await Employee.findByIdAndUpdate(
      { _id: id, organizationId: organization._id },
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );
    if (!employee) {
      return NextResponse.json(
        { success: false, error: "Employee not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({
      success: true,
      data: employee,
      message: "Employee updated successfully.",
    });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "Employee code or email is already in use." },
        { status: 409 }
      );
    }
    if (error?.name === "ValidationError") {
      return NextResponse.json(
        { success: false, error: "Employee details are invalid." },
        { status: 400 }
      );
    }
    console.error("Failed to update employee:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update employee." },
      { status: 500 }
    );
  }
}
