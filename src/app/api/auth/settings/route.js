import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import {
  getSystemSettings,
  serializeSystemSettings,
} from "@/lib/systemSettings";
import User from "@/models/User";
import SystemSettings from "@/models/SystemSettings";

const allowedSettings = [
  "siteName",
  "language",
  "theme",
  "publicRegistration",
  "currency",
  "timeZone",
  "sessionTimeoutMinutes",
  "twoFactorEnforced",
  "billingEmail",
];

const validTimeZones = [
  "America/New_York",
  "Etc/UTC",
  "Asia/Kolkata",
  "Asia/Kathmandu",
];

export async function GET(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  try {
    const settings = await getSystemSettings();
    return Response.json(
      { settings: serializeSystemSettings(settings) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("System settings load error:", error);
    return Response.json(
      { error: "Unable to load system settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length === 0 ||
    Object.keys(body).some((key) => !allowedSettings.includes(key))
  ) {
    return Response.json({ error: "Invalid system settings" }, { status: 400 });
  }

  const updates = {};
  if (Object.hasOwn(body, "language")) {
    if (!["en", "ne", "hi"].includes(body.language)) {
      return Response.json({ error: "Choose English, Nepali, or Hindi" }, { status: 400 });
    }
    updates.language = body.language;
  }

  if (Object.hasOwn(body, "siteName")) {
    if (
      typeof body.siteName !== "string" ||
      body.siteName.trim().length < 2 ||
      body.siteName.trim().length > 80
    ) {
      return Response.json(
        { error: "Workspace title must be between 2 and 80 characters" },
        { status: 400 }
      );
    }
    updates.siteName = body.siteName.trim();
  }

  if (Object.hasOwn(body, "theme")) {
    if (!["light", "dark", "system"].includes(body.theme)) {
      return Response.json({ error: "Invalid theme selection" }, { status: 400 });
    }
    updates.theme = body.theme;
  }

  if (Object.hasOwn(body, "publicRegistration")) {
    if (typeof body.publicRegistration !== "boolean") {
      return Response.json(
        { error: "Public registration must be enabled or disabled" },
        { status: 400 }
      );
    }
    updates.publicRegistration = body.publicRegistration;
  }

  if (Object.hasOwn(body, "currency")) {
    if (!["USD", "EUR", "GBP", "NPR"].includes(body.currency)) {
      return Response.json({ error: "Invalid currency selection" }, { status: 400 });
    }
    updates.currency = body.currency;
  }

  if (Object.hasOwn(body, "timeZone")) {
    if (!validTimeZones.includes(body.timeZone)) {
      return Response.json(
        { error: "Invalid time zone selection" },
        { status: 400 }
      );
    }
    updates.timeZone = body.timeZone;
  }

  if (Object.hasOwn(body, "sessionTimeoutMinutes")) {
    const timeout = body.sessionTimeoutMinutes;
    if (!Number.isInteger(timeout) || timeout < 5 || timeout > 10080) {
      return Response.json(
        { error: "Session timeout must be between 5 and 10,080 minutes" },
        { status: 400 }
      );
    }
    updates.sessionTimeoutMinutes = timeout;
  }

  if (Object.hasOwn(body, "twoFactorEnforced")) {
    if (typeof body.twoFactorEnforced !== "boolean") {
      return Response.json(
        { error: "MFA enforcement must be enabled or disabled" },
        { status: 400 }
      );
    }
    if (body.twoFactorEnforced) {
      const unenrolledAdmins = await User.countDocuments({
        role: "ADMIN",
        active: { $ne: false },
        mfaEnabled: { $ne: true },
      });
      if (unenrolledAdmins > 0) {
        return Response.json(
          {
            error:
              "Every active administrator must enroll in MFA before enforcement can be enabled.",
          },
          { status: 409 }
        );
      }
    }
    updates.twoFactorEnforced = body.twoFactorEnforced;
  }

  if (Object.hasOwn(body, "billingEmail")) {
    if (typeof body.billingEmail !== "string" || body.billingEmail.length > 254) {
      return Response.json({ error: "Invalid billing email" }, { status: 400 });
    }
    const billingEmail = body.billingEmail.trim().toLowerCase();
    if (billingEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail)) {
      return Response.json({ error: "Enter a valid billing email" }, { status: 400 });
    }
    updates.billingEmail = billingEmail;
  }

  try {
    const settings = await SystemSettings.findOneAndUpdate(
      { _id: "global" },
      { $set: updates, $setOnInsert: { _id: "global" } },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return Response.json(
      { settings: serializeSystemSettings(settings) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("System settings update error:", error);
    return Response.json(
      { error: "Unable to update system settings" },
      { status: 500 }
    );
  }
}
