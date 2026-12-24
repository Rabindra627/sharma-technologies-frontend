import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ensureTenant, audit } from "@/lib/telehealth";
import TelehealthPatient from "@/models/TelehealthPatient";
import TelehealthDoctor from "@/models/TelehealthDoctor";

export async function PATCH(request, { params }) {
  try {
    await connectDB();
    const { role } = await params;
    const tenantId = await ensureTenant(request);
    const body = await request.json();
    const accessId = String(body.accessId || "").trim().toUpperCase();
    if (!accessId || !["patient", "doctor"].includes(role)) {
      return NextResponse.json({ success: false, error: "Role and access ID are required." }, { status: 400 });
    }
    const Model = role === "patient" ? TelehealthPatient : TelehealthDoctor;
    const profile = await Model.findOne({ tenantId, accessId });
    if (!profile) return NextResponse.json({ success: false, error: "Profile was not found." }, { status: 404 });

    const editable = ["name", "phone", "email", "bio"];
    if (role === "doctor") editable.push("specialty", "department", "clinicName", "subSpecialties", "languages", "qualifications", "experienceYears");
    for (const field of editable) {
      if (body[field] !== undefined) profile[field] = body[field];
    }
    await profile.save();
    await audit(tenantId, `${role}_profile_updated`, role, String(profile._id), "success", { accessId });
    return NextResponse.json({ success: true, data: profile });
  } catch (error) {
    console.error("Telehealth profile update failed:", error);
    return NextResponse.json({ success: false, error: error.message || "Profile update failed." }, { status: 500 });
  }
}
