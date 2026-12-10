import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import Department from "@/models/Department";
import Employee from "@/models/Employee";
import User from "@/models/User";
import { getUserOrganization } from "@/lib/organizations";

const VALID_STATUSES = ["active", "on-leave", "inactive"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LENGTHS = {
  employeeCode: 30,
  fullName: 120,
  email: 254,
  department: 100,
  jobTitle: 100,
};

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateEmployee(body, partial = false) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Employee details are required." };
  }
  const fields = ["employeeCode", "fullName", "email", "phone", "department", "jobTitle"];
  const requiredFields = ["employeeCode", "fullName", "email", "department", "jobTitle"];
  const data = {};
  for (const field of fields) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) {
      if (!partial && requiredFields.includes(field)) {
        return { error: `${field} is required.` };
      }
      continue;
    }
    if (typeof body[field] !== "string") {
      return { error: `${field} must be text.` };
    }
    data[field] = body[field].trim();
  }
  if (Object.prototype.hasOwnProperty.call(body, "hireDate") || !partial) {
    if (!isValidDate(body.hireDate)) {
      return { error: "Enter a valid hire date." };
    }
    data.hireDate = new Date(`${body.hireDate}T00:00:00.000Z`);
  }
  if (Object.prototype.hasOwnProperty.call(body, "status") || !partial) {
    if (!VALID_STATUSES.includes(body.status)) {
      return { error: "Choose a valid employee status." };
    }
    data.status = body.status;
  }
  for (const field of ["employeeCode", "fullName", "department", "jobTitle"]) {
    if (Object.prototype.hasOwnProperty.call(data, field) && !data[field]) {
      return { error: `${field} is required.` };
    }
  }
  for (const [field, maxLength] of Object.entries(MAX_LENGTHS)) {
    if (data[field]?.length > maxLength) {
      return { error: `${field} cannot exceed ${maxLength} characters.` };
    }
  }
  if (
    Object.prototype.hasOwnProperty.call(data, "email") &&
    (!data.email || !EMAIL_PATTERN.test(data.email))
  ) {
    return { error: "Enter a valid employee email address." };
  }
  if (
    Object.prototype.hasOwnProperty.call(data, "phone") &&
    data.phone.length > 30
  ) {
    return { error: "Phone number cannot exceed 30 characters." };
  }
  if (!partial && !Object.keys(data).length) {
    return { error: "Employee details are required." };
  }
  return { data };
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "employee-management");
    if (access.response) return access.response;

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const filter = {
      organizationId: organization._id,
      ...(VALID_STATUSES.includes(status) ? { status } : {}),
    };
    const employees = await Employee.find(filter).sort({ fullName: 1 }).lean();
    return NextResponse.json({ success: true, data: employees });
  } catch (error) {
    console.error("Failed to load employees:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load employees." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const access = await requireDashboardModule(request, "employee-management");
    if (access.response) return access.response;

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Request body must be valid JSON." },
        { status: 400 }
      );
    }
    const validation = validateEmployee(body);
    if (validation.error) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const department = await Department.findOne({
      nameKey: validation.data.department.toLocaleLowerCase("en-US"),
      status: "active",
    }).select("_id");
    if (!department) {
      return NextResponse.json(
        {
          success: false,
          error: "Select an active department from the department directory.",
        },
        { status: 400 }
      );
    }
    const user = await User.findOne({ email: validation.data.email })
      .select("_id")
      .lean();
    if (user) {
      const linkedUser = await User.findOne({
        _id: user._id,
        organizationId: organization._id,
      }).select("_id");
      if (!linkedUser) {
        return NextResponse.json(
          { success: false, error: "This employee account belongs to another company." },
          { status: 409 }
        );
      }
    }
    const employee = await Employee.create({
      ...validation.data,
      userId: user?._id || null,
      organizationId: organization._id,
    });
    return NextResponse.json(
      { success: true, data: employee, message: "Employee added successfully." },
      { status: 201 }
    );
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
    console.error("Failed to create employee:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create employee." },
      { status: 500 }
    );
  }
}
