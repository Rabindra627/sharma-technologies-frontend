import mongoose from "mongoose";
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

function exactNamePattern(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped}$`, "i");
}

async function getEmployeeCount(name) {
  const [result] = await Employee.aggregate([
    { $match: { department: exactNamePattern(name) } },
    { $count: "count" },
  ]);
  return result?.count || 0;
}

function validateUpdates(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Department updates are required." };
  }

  const updates = {};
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
        updates[field] = "";
        continue;
      }
      const sanitizedValue = sanitizeRichText(value);
      if (sanitizedValue.length > 50_000) {
        return { error: `${field} formatting is too large.` };
      }
      updates[field] = sanitizedValue;
    } else {
      updates[field] = value;
      if (updates[field].length > MAX_LENGTHS[field]) {
        return { error: `${field} cannot exceed ${MAX_LENGTHS[field]} characters.` };
      }
    }
  }

  if (Object.hasOwn(updates, "name")) {
    if (!updates.name) return { error: "Department name is required." };
    updates.nameKey = updates.name.toLocaleLowerCase("en-US");
  }
  if (Object.hasOwn(updates, "code")) {
    updates.code = updates.code.toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]*$/.test(updates.code)) {
      return { error: "Use only letters, numbers, and hyphens in the department code." };
    }
  }
  if (Object.hasOwn(body, "status")) {
    if (!VALID_STATUSES.includes(body.status)) {
      return { error: "Choose a valid department status." };
    }
    updates.status = body.status;
  }
  if (!Object.keys(updates).length) {
    return { error: "No department fields provided." };
  }

  return { data: updates };
}

export async function PATCH(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "employee-management");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid department ID." },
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
    const validation = validateUpdates(body);
    if (validation.error) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    await connectDB();
    const department = await Department.findById(id);
    if (!department) {
      return NextResponse.json(
        { success: false, error: "Department not found." },
        { status: 404 }
      );
    }

    const previousName = department.name;
    department.set(validation.data);
    await department.save();

    if (Object.hasOwn(validation.data, "name") && previousName !== department.name) {
      await Employee.updateMany(
        { department: exactNamePattern(previousName) },
        { $set: { department: department.name } }
      );
    }

    const employeeCount = await getEmployeeCount(department.name);
    return NextResponse.json({
      success: true,
      data: { ...department.toObject(), employeeCount },
      message: "Department updated successfully.",
    });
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
    console.error("Failed to update department:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update department." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "employee-management");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid department ID." },
        { status: 400 }
      );
    }

    await connectDB();
    const department = await Department.findById(id).lean();
    if (!department) {
      return NextResponse.json(
        { success: false, error: "Department not found." },
        { status: 404 }
      );
    }
    const employeeCount = await getEmployeeCount(department.name);
    if (employeeCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Departments with assigned employees cannot be deleted. Set the department inactive instead.",
        },
        { status: 409 }
      );
    }

    await Department.deleteOne({ _id: id });
    return NextResponse.json({
      success: true,
      message: "Department deleted successfully.",
    });
  } catch (error) {
    console.error("Failed to delete department:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete department." },
      { status: 500 }
    );
  }
}
