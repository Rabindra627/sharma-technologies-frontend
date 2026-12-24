import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ensureTenant } from "@/lib/telehealth";
import TelehealthConsultation from "@/models/TelehealthConsultation";
import TelehealthPrescription from "@/models/TelehealthPrescription";
import TelehealthTriage from "@/models/TelehealthTriage";

export async function GET(request, { params }) {
  try {
    await connectDB();
    const { role } = await params;
    const tenantId = await ensureTenant(request);

    if (role === "doctor") {
      const consultations = await TelehealthConsultation.find({ tenantId })
        .populate("patientId doctorId")
        .sort({ scheduledAt: 1 })
        .limit(100);
      const prescriptions = await TelehealthPrescription.find({ tenantId })
        .sort({ createdAt: -1 })
        .limit(100);
      return NextResponse.json({
        success: true,
        data: { consultations, prescriptions },
      });
    }

    if (role === "patient") {
      const consultations = await TelehealthConsultation.find({ tenantId })
        .populate("doctorId")
        .sort({ scheduledAt: 1 })
        .limit(100);
      const triage = await TelehealthTriage.find({ tenantId })
        .sort({ createdAt: -1 })
        .limit(20);
      return NextResponse.json({
        success: true,
        data: { consultations, triage },
      });
    }

    return NextResponse.json({ success: false, error: "Unknown role." }, { status: 404 });
  } catch (error) {
    console.error("Telehealth role GET failed:", error);
    return NextResponse.json({ success: false, error: "Failed to load role data." }, { status: 500 });
  }
}
