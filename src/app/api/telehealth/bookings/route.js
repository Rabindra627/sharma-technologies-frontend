import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ensureTenant, audit } from "@/lib/telehealth";
import TelehealthPatient from "@/models/TelehealthPatient";
import TelehealthDoctor from "@/models/TelehealthDoctor";
import TelehealthConsultation from "@/models/TelehealthConsultation";

export async function POST(request) {
  try {
    await connectDB();
    const tenantId = await ensureTenant(request);
    const body = await request.json();
    const patient = await TelehealthPatient.findOne({ tenantId, accessId: String(body.patientAccessId || "").toUpperCase() });
    const doctor = await TelehealthDoctor.findOne({ tenantId, _id: body.doctorId, active: true });
    if (!patient) return NextResponse.json({ success: false, error: "Patient access ID was not found." }, { status: 404 });
    if (!doctor) return NextResponse.json({ success: false, error: "Specialist was not found." }, { status: 404 });
    if (!body.scheduledAt) return NextResponse.json({ success: false, error: "Appointment slot is required." }, { status: 400 });

    const scheduledAt = new Date(body.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) return NextResponse.json({ success: false, error: "Invalid appointment slot." }, { status: 400 });
    const consultation = await TelehealthConsultation.create({
      tenantId,
      patientId: patient._id,
      doctorId: doctor._id,
      scheduledAt,
      clinicalBrief: body.clinicalBrief || "",
      status: "scheduled",
    });
    await audit(tenantId, "appointment_booked", "consultation", String(consultation._id), "success", { department: doctor.department, clinicName: doctor.clinicName });
    return NextResponse.json({ success: true, data: consultation }, { status: 201 });
  } catch (error) {
    console.error("Telehealth booking failed:", error);
    return NextResponse.json({ success: false, error: error.message || "Booking failed." }, { status: 500 });
  }
}
