import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";
import Department from "@/models/Department";
import Employee from "@/models/Employee";

const VALID_STATUSES = ["active", "inactive"];
const MAX_LENGTHS = {
  name: 100,
  code: 20,
  description: 500,
  managerName: 120,
};

function validateDepartment(body, partial = false) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Department details are required." };
  }

  const data = {};
  for (const field of Object.keys(MAX_LENGTHS)) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
    if (typeof body[field] !== "string") {
      return { error: `${field} must be text.` };
    }
    const value = body[field].trim();
    if (field === "description") {
      const plainValue = getRichTextText(value).trim();
      if (value.length > 50_000 || plainValue.length > MAX_LENGTHS[field]) {
        return { error: `${field} cannot exceed ${MAX_LENGTHS[field]} characters.` };
      }
      if (!plainValue) {
        data[field] = "";
        continue;
      }
      const sanitizedValue = sanitizeRichText(value);
      if (sanitizedValue.length > 50_000) {
        return { error: `${field} formatting is too large.` };
      }
      data[field] = sanitizedValue;
    } else {
      data[field] = value;
    }
  }

  if (!partial && (!data.name || !data.code)) {
    return { error: "Department name and code are required." };
  }
  if (Object.hasOwn(data, "name")) {
    if (!data.name) return { error: "Department name is required." };
    data.nameKey = data.name.toLocaleLowerCase("en-US");
  }
  if (Object.hasOwn(data, "code")) {
    data.code = data.code.toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]*$/.test(data.code)) {
      return { error: "Use only letters, numbers, and hyphens in the department code." };
    }
  }
  for (const [field, maxLength] of Object.entries(MAX_LENGTHS)) {
    if (field !== "description" && data[field]?.length > maxLength) {
      return { error: `${field} cannot exceed ${maxLength} characters.` };
    }
  }

  if (Object.hasOwn(body, "status") || !partial) {
    const status = body.status ?? "active";
    if (!VALID_STATUSES.includes(status)) {
      return { error: "Choose a valid department status." };
    }
    data.status = status;
  }

  return { data };
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "employee-management");
    if (access.response) return access.response;

    await connectDB();
    const departments = await Department.find()
      .sort({ name: 1 })
      .lean();
    const employeeCounts = await Employee.aggregate([
      {
        $group: {
          _id: { $toLower: { $trim: { input: "$department" } } },
          name: { $first: { $trim: { input: "$department" } } },
          count: { $sum: 1 },
        },
      },
    ]);
    const countByName = new Map(
      employeeCounts.map(({ _id, count }) => [_id, count])
    );
    const managedNames = new Set(departments.map(({ nameKey }) => nameKey));
    const unmanaged = employeeCounts
      .filter(({ _id }) => _id && !managedNames.has(_id))
      .map(({ name, count }) => ({ name, employeeCount: count }))
      .sort((left, right) => left.name.localeCompare(right.name));

    return NextResponse.json({
      success: true,
      data: departments.map((department) => ({
        ...department,
        employeeCount:
          countByName.get(department.nameKey) || 0,
      })),
      unmanaged,
    });
  } catch (error) {
    console.error("Failed to load departments:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load departments." },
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

    const validation = validateDepartment(body);
    if (validation.error) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    await connectDB();
    const department = await Department.create(validation.data);
    return NextResponse.json(
      {
        success: true,
        data: { ...department.toObject(), employeeCount: 0 },
        message: "Department created successfully.",
      },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "Department name or code is already in use." },
        { status: 409 }
      );
    }
    if (error?.name === "ValidationError") {
      return NextResponse.json(
        { success: false, error: "Department details are invalid." },
        { status: 400 }
      );
    }
    console.error("Failed to create department:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create department." },
      { status: 500 }
    );
  }
}
