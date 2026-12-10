import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { getAttendancePolicy, isValidIpRange } from "@/lib/attendance";
import { getUserOrganization } from "@/lib/organizations";
import AttendancePolicy from "@/models/AttendancePolicy";

const VALID_TIME_ZONES = [
  "UTC",
  "America/New_York",
  "Etc/UTC",
  "Asia/Kolkata",
  "Asia/Kathmandu",
];

function validatePolicy(body) {
  const updates = {};
  for (const field of [
    "locationRequired",
    "ipRestrictionEnabled",
    "requireKnownDevice",
  ]) {
    if (Object.hasOwn(body, field)) {
      if (typeof body[field] !== "boolean") {
        return { error: `${field} must be a boolean.` };
      }
      updates[field] = body[field];
    }
  }
  if (Object.hasOwn(body, "officeLatitude")) {
    if (
      body.officeLatitude !== null &&
      (!Number.isFinite(body.officeLatitude) ||
        body.officeLatitude < -90 ||
        body.officeLatitude > 90)
    ) {
      return { error: "Office latitude is invalid." };
    }
    updates.officeLatitude = body.officeLatitude;
  }
  if (Object.hasOwn(body, "officeLongitude")) {
    if (
      body.officeLongitude !== null &&
      (!Number.isFinite(body.officeLongitude) ||
        body.officeLongitude < -180 ||
        body.officeLongitude > 180)
    ) {
      return { error: "Office longitude is invalid." };
    }
    updates.officeLongitude = body.officeLongitude;
  }
  if (Object.hasOwn(body, "radiusMeters")) {
    if (
      !Number.isInteger(body.radiusMeters) ||
      body.radiusMeters < 1 ||
      body.radiusMeters > 100000
    ) {
      return { error: "Radius must be between 1 and 100,000 meters." };
    }
    updates.radiusMeters = body.radiusMeters;
  }
  if (Object.hasOwn(body, "qrLifetimeSeconds")) {
    if (
      !Number.isInteger(body.qrLifetimeSeconds) ||
      body.qrLifetimeSeconds < 10 ||
      body.qrLifetimeSeconds > 300
    ) {
      return { error: "QR lifetime must be between 10 and 300 seconds." };
    }
    updates.qrLifetimeSeconds = body.qrLifetimeSeconds;
  }
  if (Object.hasOwn(body, "timeZone")) {
    if (!VALID_TIME_ZONES.includes(body.timeZone)) {
      return { error: "Choose a supported attendance time zone." };
    }
    updates.timeZone = body.timeZone;
  }
  if (Object.hasOwn(body, "allowedIpRanges")) {
    if (
      !Array.isArray(body.allowedIpRanges) ||
      body.allowedIpRanges.length > 20 ||
      body.allowedIpRanges.some((range) => !isValidIpRange(range))
    ) {
      return { error: "Enter up to 20 valid IPv4 or IPv6 CIDR ranges." };
    }
    updates.allowedIpRanges = [...new Set(body.allowedIpRanges)];
  }
  if (
    (updates.locationRequired ?? body.locationRequired) &&
    updates.officeLatitude === null
  ) {
    return { error: "Set an office latitude when location validation is enabled." };
  }
  if (
    (updates.locationRequired ?? body.locationRequired) &&
    updates.officeLongitude === null
  ) {
    return { error: "Set an office longitude when location validation is enabled." };
  }
  return { updates };
}

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
    if (access.response) return access.response;
    await connectDB();
    const organization = await getUserOrganization(access.user);
    return NextResponse.json({
      success: true,
      data: await getAttendancePolicy(organization._id),
    });
  } catch (error) {
    console.error("Failed to load attendance policy:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load attendance policy." },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const access = await requireDashboardModule(request, "payroll-attendance");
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
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: "Attendance policy updates are required." },
        { status: 400 }
      );
    }
    const validation = validatePolicy(body);
    if (validation.error) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }
    if (!Object.keys(validation.updates).length) {
      return NextResponse.json(
        { success: false, error: "No attendance policy fields provided." },
        { status: 400 }
      );
    }

    await connectDB();
    const organization = await getUserOrganization(access.user);
    const current = await getAttendancePolicy(organization._id);
    const next = { ...current, ...validation.updates };
    if (
      next.locationRequired &&
      (next.officeLatitude == null || next.officeLongitude == null)
    ) {
      return NextResponse.json(
        { success: false, error: "Set both office coordinates before enabling location validation." },
        { status: 400 }
      );
    }
    if (
      next.ipRestrictionEnabled &&
      (!Array.isArray(next.allowedIpRanges) || !next.allowedIpRanges.length)
    ) {
      return NextResponse.json(
        { success: false, error: "Add at least one allowed IP range before enabling IP validation." },
        { status: 400 }
      );
    }
    const policy = await AttendancePolicy.findOneAndUpdate(
      { organizationId: organization._id },
      { $set: validation.updates },
      { returnDocument: "after", runValidators: true, upsert: true }
    ).lean();
    return NextResponse.json({ success: true, data: policy });
  } catch (error) {
    console.error("Failed to update attendance policy:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update attendance policy." },
      { status: 500 }
    );
  }
}
