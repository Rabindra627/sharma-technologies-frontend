import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { normalizeOrganizationName, organizationSlug } from "@/lib/organizations";
import { sanitizeRichText } from "@/lib/richText";
import Organization from "@/models/Organization";
import User from "@/models/User";

const STRING_FIELDS = [
  "name",
  "registrationNumber",
  "taxId",
  "email",
  "phone",
  "website",
  "address",
  "city",
  "country",
  "industry",
  "description",
];
const COMPANY_SIZES = ["", "1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"];

function validateUpdates(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Company updates are required." };
  }
  const updates = {};
  for (const field of STRING_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
    if (typeof body[field] !== "string") {
      return { error: `${field} must be text.` };
    }
    updates[field] = body[field].trim();
  }
  if (Object.hasOwn(updates, "name")) {
    updates.name = normalizeOrganizationName(updates.name);
    if (!updates.name) return { error: "Company name is required." };
    if (updates.name.length > 160) {
      return { error: "Company name cannot exceed 160 characters." };
    }
    updates.slug = organizationSlug(updates.name);
  }
  const limits = {
    registrationNumber: 80,
    taxId: 80,
    email: 254,
    phone: 30,
    website: 255,
    address: 255,
    city: 120,
    country: 120,
    industry: 120,
    description: 1000,
  };
  for (const [field, limit] of Object.entries(limits)) {
    if (Object.hasOwn(updates, field) && updates[field].length > limit) {
      return { error: `${field} cannot exceed ${limit} characters.` };
    }
  }
  if (Object.hasOwn(updates, "email") && updates.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email)) {
    return { error: "Enter a valid company email address." };
  }
  for (const field of ["registrationNumber", "taxId"]) {
    if (Object.hasOwn(updates, field) && !updates[field]) {
      updates[field] = undefined;
    }
    if (Object.hasOwn(updates, "description")) {
      updates.description = sanitizeRichText(updates.description);
    }
  }
  if (Object.hasOwn(body, "size")) {
    if (!COMPANY_SIZES.includes(body.size)) {
      return { error: "Choose a valid company size." };
    }
    updates.size = body.size;
  }
  if (Object.hasOwn(body, "active")) {
    if (typeof body.active !== "boolean") {
      return { error: "Company status must be active or inactive." };
    }
    updates.active = body.active;
  }
  if (Object.hasOwn(body, "ownerUserId")) {
    if (
      body.ownerUserId !== null &&
      (typeof body.ownerUserId !== "string" ||
        !mongoose.isValidObjectId(body.ownerUserId))
    ) {
      return { error: "Choose a valid company owner." };
    }
    updates.ownerUserId = body.ownerUserId || null;
  }
  if (!Object.keys(updates).length) {
    return { error: "No company fields provided." };
  }
  return { data: updates };
}

export async function PATCH(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "company-management");
    if (access.response) return access.response;
    if (!access.isAdmin) {
      return NextResponse.json(
        { success: false, error: "Only administrators can update companies." },
        { status: 403 }
      );
    }

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid company ID." },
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
    if (
      validation.data.ownerUserId &&
      !(await User.exists({
        _id: validation.data.ownerUserId,
        active: { $ne: false },
      }))
    ) {
      return NextResponse.json(
        { success: false, error: "Choose an active company owner." },
        { status: 400 }
      );
    }
    const company = await Organization.findById(id);
    if (!company) {
      return NextResponse.json(
        { success: false, error: "Company not found." },
        { status: 404 }
      );
    }
    const previousName = company.name;
    company.set(validation.data);
    await company.save();
    if (Object.hasOwn(validation.data, "name") && previousName !== company.name) {
      await User.updateMany(
        { organizationId: company._id },
        { $set: { organization: company.name } }
      );
    }

    await company.populate("ownerUserId", "name email");
    return NextResponse.json({
      success: true,
      data: company,
      message: "Company updated successfully.",
    });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { success: false, error: "A company with this name, registration number, or tax ID already exists." },
        { status: 409 }
      );
    }
    if (error?.name === "ValidationError") {
      return NextResponse.json(
        { success: false, error: "Company details are invalid." },
        { status: 400 }
      );
    }
    console.error("Failed to update company:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update company." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "company-management");
    if (access.response) return access.response;
    if (!access.isAdmin) {
      return NextResponse.json(
        { success: false, error: "Only administrators can deactivate companies." },
        { status: 403 }
      );
    }

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid company ID." },
        { status: 400 }
      );
    }
    await connectDB();
    const referencedUser = await User.exists({ organizationId: id });
    if (referencedUser) {
      return NextResponse.json(
        {
          success: false,
          error: "Companies with assigned users cannot be deleted. Deactivate the company instead.",
        },
        { status: 409 }
      );
    }
    const company = await Organization.findByIdAndDelete(id);
    if (!company) {
      return NextResponse.json(
        { success: false, error: "Company not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({
      success: true,
      message: "Company deleted successfully.",
    });
  } catch (error) {
    console.error("Failed to delete company:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete company." },
      { status: 500 }
    );
  }
}
