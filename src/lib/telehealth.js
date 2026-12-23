import { connectDB } from "@/lib/mongodb";
import TelehealthTenant from "@/models/TelehealthTenant";

export function getTenantId(request) {
  const tenantId =
    request.headers.get("x-tenant-id") ||
    process.env.DEFAULT_TELEHEALTH_TENANT ||
    "default";
  return tenantId.trim().toLowerCase();
}

export async function ensureTenant(request) {
  await connectDB();
  const tenantId = getTenantId(request);
  await TelehealthTenant.findOneAndUpdate(
    { tenantId },
    { $setOnInsert: { tenantId, name: tenantId === "default" ? "Default Clinic" : tenantId } },
    { upsert: true, new: true }
  );
  return tenantId;
}

export async function audit(tenantId, action, resourceType, resourceId = "", outcome = "success", metadata = {}, actorId = "system") {
  const TelehealthAuditEvent = (await import("@/models/TelehealthAuditEvent")).default;
  await TelehealthAuditEvent.create({ tenantId, actorId, action, resourceType, resourceId, outcome, metadata });
}

export function errorResponse(message, status = 400) {
  return Response.json({ success: false, error: message }, { status });
}
