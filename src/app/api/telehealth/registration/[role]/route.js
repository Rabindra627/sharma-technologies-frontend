import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ensureTenant, audit } from "@/lib/telehealth";
import TelehealthPatient from "@/models/TelehealthPatient";
import TelehealthDoctor from "@/models/TelehealthDoctor";

function makeId(role) {
  const prefix = role === "doctor" ? "DR" : "PT";
  return `${prefix}-${Date.now().toString(36).slice(-5).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

export async function POST(request, { params }) {
  try {
    await connectDB();
    const { role } = await params;
    if (!["patient", "doctor"].includes(role)) {
      return NextResponse.json({ success: false, error: "Unknown role." }, { status: 404 });
    }
    const tenantId = await ensureTenant(request);
    const body = await request.json();

    if (role === "patient") {
      if (!body.name) return NextResponse.json({ success: false, error: "Patient name is required." }, { status: 400 });
      const accessId = makeId(role);
      const patient = await TelehealthPatient.create({
        tenantId,
        accessId,
        externalUserId: body.externalUserId || accessId,
        name: body.name,
        dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
        sex: body.sex || "",
        phone: body.phone || "",
        allergies: body.allergies || [],
        activeMedications: body.activeMedications || [],
        departmentPreference: body.departmentPreference || "",
      });
      await audit(tenantId, "patient_registered", "patient", String(patient._id), "success", { accessId });
      return NextResponse.json({ success: true, data: patient, accessId }, { status: 201 });
    }

    if (!body.name || !body.specialty || !body.department || !body.licenseId) {
      return NextResponse.json({ success: false, error: "Name, specialty, department, and license ID are required." }, { status: 400 });
    }
    const accessId = makeId(role);
    const doctor = await TelehealthDoctor.create({
      tenantId,
      accessId,
      name: body.name,
      specialty: body.specialty,
      department: body.department,
      clinicName: body.clinicName || "",
      subSpecialties: body.subSpecialties || [],
      languages: body.languages || [],
      feeTier: body.feeTier || "standard",
      licenseId: body.licenseId,
      verified: false,
      availableSlots: body.availableSlots || [],
    });
    await audit(tenantId, "doctor_registered", "doctor", String(doctor._id), "success", { accessId });
    return NextResponse.json({ success: true, data: doctor, accessId }, { status: 201 });
  } catch (error) {
    console.error("Telehealth registration failed:", error);
    return NextResponse.json({ success: false, error: error.message || "Registration failed." }, { status: 500 });
  }
}

export async function GET(request, { params }) {
  try {
    await connectDB();
    const { role } = await params;
    const tenantId = await ensureTenant(request);
    const accessId = new URL(request.url).searchParams.get("accessId");
    if (!accessId) return NextResponse.json({ success: false, error: "Access ID is required." }, { status: 400 });
    const Model = role === "doctor" ? TelehealthDoctor : role === "patient" ? TelehealthPatient : null;
    if (!Model) return NextResponse.json({ success: false, error: "Unknown role." }, { status: 404 });
    const data = await Model.findOne({ tenantId, accessId: accessId.trim().toUpperCase() });
    if (!data) return NextResponse.json({ success: false, error: "Access ID was not found." }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Telehealth registration lookup failed:", error);
    return NextResponse.json({ success: false, error: "Lookup failed." }, { status: 500 });
  }
}
