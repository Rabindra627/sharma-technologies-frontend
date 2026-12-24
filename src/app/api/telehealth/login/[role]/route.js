import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ensureTenant, audit } from "@/lib/telehealth";
import TelehealthPatient from "@/models/TelehealthPatient";
import TelehealthDoctor from "@/models/TelehealthDoctor";

export async function POST(request, { params }) {
  try {
    await connectDB();
    const { role } = await params;
    if (!["patient", "doctor"].includes(role)) {
      return NextResponse.json({ success: false, error: "Unknown role." }, { status: 404 });
    }
    const tenantId = await ensureTenant(request);
    const { accessId } = await request.json();
    if (!accessId) {
      return NextResponse.json({ success: false, error: "Access ID is required." }, { status: 400 });
    }
    const Model = role === "patient" ? TelehealthPatient : TelehealthDoctor;
    const profile = await Model.findOne({ tenantId, accessId: String(accessId).trim().toUpperCase() });
    if (!profile) {
      return NextResponse.json({ success: false, error: "Access ID was not found for this tenant." }, { status: 404 });
    }
    await audit(tenantId, `${role}_login`, role, String(profile._id), "success", { accessId: profile.accessId });
    return NextResponse.json({ success: true, data: profile, accessId: profile.accessId });
  } catch (error) {
    console.error("Telehealth login failed:", error);
    return NextResponse.json({ success: false, error: "Login failed." }, { status: 500 });
  }
}
