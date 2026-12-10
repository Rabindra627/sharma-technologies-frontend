import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import {
  normalizeOrganizationName,
  organizationSlug,
} from "@/lib/organizations";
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

function validateCompany(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Company details are required." };
  }

  const data = {};
  for (const field of STRING_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
    if (typeof body[field] !== "string") {
      return { error: `${field} must be text.` };
    }
    data[field] = body[field].trim();
  }

  if (Object.hasOwn(data, "name")) {
    data.name = normalizeOrganizationName(data.name);
    if (!data.name) return { error: "Company name is required." };
    if (data.name.length > 160) {
      return { error: "Company name cannot exceed 160 characters." };
    }
    data.slug = organizationSlug(data.name);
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
    if (Object.hasOwn(data, field) && data[field].length > limit) {
      return { error: `${field} cannot exceed ${limit} characters.` };
    }
  }

  if (Object.hasOwn(data, "email") && data.email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      return { error: "Enter a valid company email address." };
    }
  }
  for (const field of ["registrationNumber", "taxId"]) {
    if (Object.hasOwn(data, field) && !data[field]) delete data[field];
  }
  if (Object.hasOwn(data, "description")) {
    data.description = sanitizeRichText(data.description);
  }
  if (Object.hasOwn(body, "size")) {
    if (!COMPANY_SIZES.includes(body.size)) {
      return { error: "Choose a valid company size." };
    }
    data.size = body.size;
  }
  if (Object.hasOwn(body, "active")) {
    if (typeof body.active !== "boolean") {
      return { error: "Company status must be active or inactive." };
    }
    data.active = body.active;
  }
  if (Object.hasOwn(body, "ownerUserId")) {
    if (
      body.ownerUserId !== null &&
      (typeof body.ownerUserId !== "string" ||
        !mongoose.isValidObjectId(body.ownerUserId))
    ) {
      return { error: "Choose a valid company owner." };
    }
    data.ownerUserId = body.ownerUserId || null;
  }

  if (!partial && (!data.name || !data.slug)) {
    return { error: "Company name is required." };
  }
  if (!Object.keys(data).length) {
    return { error: "No company fields provided." };
  }
  return { data };
}

async function validateOwner(ownerUserId) {
  if (!ownerUserId) return true;
  return Boolean(
    await User.exists({ _id: ownerUserId, active: { $ne: false } })
  );
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "company-management");
    if (access.response) return access.response;

    await connectDB();
    const filter = access.isAdmin
      ? {}
      : access.user.organizationId
        ? { _id: access.user.organizationId }
        : { _id: null };
    const companies = await Organization.find(filter)
      .populate("ownerUserId", "name email")
      .sort({ name: 1 })
      .lean();
    const [activeCount, inactiveCount] = await Promise.all([
      Organization.countDocuments({ ...filter, active: { $ne: false } }),
      Organization.countDocuments({ ...filter, active: false }),
    ]);

    return NextResponse.json({
      success: true,
      data: companies.map((company) => ({
        ...company,
        description: sanitizeRichText(company.description),
      })),
      analytics: {
        totalCompanies: companies.length,
        activeCompanies: activeCount,
        inactiveCompanies: inactiveCount,
      },
    });
  } catch (error) {
    console.error("Failed to load companies:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load companies." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const access = await requireDashboardModule(request, "company-management");
    if (access.response) return access.response;
    if (!access.isAdmin) {
      return NextResponse.json(
        { success: false, error: "Only administrators can create companies." },
        { status: 403 }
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
    const validation = validateCompany(body);
    if (validation.error) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    await connectDB();
    if (!(await validateOwner(validation.data.ownerUserId))) {
      return NextResponse.json(
        { success: false, error: "Choose an active company owner." },
        { status: 400 }
      );
    }
    const company = await Organization.create(validation.data);
    return NextResponse.json(
      {
        success: true,
        data: company,
        message: "Company created successfully.",
      },
      { status: 201 }
    );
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
    console.error("Failed to create company:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create company." },
      { status: 500 }
    );
  }
}
