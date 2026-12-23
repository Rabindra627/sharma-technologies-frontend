import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ensureTenant, audit } from "@/lib/telehealth";
import TelehealthPatient from "@/models/TelehealthPatient";
import TelehealthDoctor from "@/models/TelehealthDoctor";
import TelehealthTriage from "@/models/TelehealthTriage";
import TelehealthConsultation from "@/models/TelehealthConsultation";
import TelehealthPrescription from "@/models/TelehealthPrescription";
import TelehealthAuditEvent from "@/models/TelehealthAuditEvent";

const RED_FLAGS = [
  "chest pain",
  "crushing chest",
  "acute dyspnea",
  "difficulty breathing",
  "severe bleeding",
  "uncontrolled bleeding",
  "loss of consciousness",
  "fainting",
  "suicidal",
  "self harm",
  "stroke",
  "facial droop",
];

const SPECIALTY_MAP = {
  chest: "Cardiology",
  heart: "Cardiology",
  breath: "Pulmonology",
  breathing: "Pulmonology",
  cough: "Pulmonology",
  skin: "Dermatology",
  rash: "Dermatology",
  fever: "General Medicine",
  pain: "General Medicine",
};

function classifyTriage(text, severity) {
  const normalized = text.toLowerCase();
  const redFlags = RED_FLAGS.filter((flag) => normalized.includes(flag));
  const score = Math.min(10, severity + (redFlags.length ? 4 : 0));
  return {
    redFlags,
    urgencyScore: score,
    urgency: redFlags.length || score >= 8 ? "emergency" : score >= 5 ? "urgent" : "routine",
  };
}

export async function GET(request, { params }) {
  try {
    await connectDB();
    const { module } = await params;
    const tenantId = await ensureTenant(request);
    const { searchParams } = new URL(request.url);

    if (module === "patients") {
      const data = await TelehealthPatient.find({ tenantId }).sort({ createdAt: -1 }).limit(100);
      return NextResponse.json({ success: true, data });
    }
    if (module === "doctors") {
      const specialty = searchParams.get("specialty");
      const filter = { tenantId, active: true, ...(specialty ? { specialty } : {}) };
      const data = await TelehealthDoctor.find(filter).sort({ name: 1 });
      return NextResponse.json({ success: true, data });
    }
    if (module === "triage") {
      const data = await TelehealthTriage.find({ tenantId }).sort({ createdAt: -1 }).limit(100);
      return NextResponse.json({ success: true, data });
    }
    if (module === "consultations") {
      const data = await TelehealthConsultation.find({ tenantId }).populate("patientId doctorId").sort({ scheduledAt: -1 }).limit(100);
      return NextResponse.json({ success: true, data });
    }
    if (module === "prescriptions") {
      const data = await TelehealthPrescription.find({ tenantId }).populate("patientId doctorId consultationId").sort({ createdAt: -1 }).limit(100);
      return NextResponse.json({ success: true, data });
    }
    if (module === "audit") {
      const data = await TelehealthAuditEvent.find({ tenantId }).sort({ createdAt: -1 }).limit(200);
      return NextResponse.json({ success: true, data });
    }
    return NextResponse.json({ success: false, error: "Unknown telehealth module." }, { status: 404 });
  } catch (error) {
    console.error("Telehealth GET failed:", error);
    return NextResponse.json({ success: false, error: "Failed to load telehealth data." }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    await connectDB();
    const { module } = await params;
    const tenantId = await ensureTenant(request);
    const body = await request.json();

    if (module === "patients") {
      const patient = await TelehealthPatient.create({ tenantId, ...body });
      await audit(tenantId, "patient_created", "patient", String(patient._id), "success", {}, body.actorId);
      return NextResponse.json({ success: true, data: patient }, { status: 201 });
    }

    if (module === "doctors") {
      const doctor = await TelehealthDoctor.create({ tenantId, ...body });
      await audit(tenantId, "doctor_created", "doctor", String(doctor._id), "success", {}, body.actorId);
      return NextResponse.json({ success: true, data: doctor }, { status: 201 });
    }

    if (module === "triage") {
      if (!body.freeText && (!Array.isArray(body.symptoms) || !body.symptoms.length)) {
        return NextResponse.json({ success: false, error: "Symptoms are required." }, { status: 400 });
      }
      const text = [body.freeText || "", ...(body.symptoms || [])].join(" ");
      const severity = Number(body.severity || 0);
      const classification = classifyTriage(text, severity);
      const triage = await TelehealthTriage.create({ tenantId, ...body, ...classification });
      await audit(tenantId, "triage_completed", "triage", String(triage._id), classification.urgency === "emergency" ? "blocked" : "success", classification, body.actorId);

      let recommendedSpecialty = "General Medicine";
      for (const [keyword, specialty] of Object.entries(SPECIALTY_MAP)) {
        if (text.toLowerCase().includes(keyword)) {
          recommendedSpecialty = specialty;
          break;
        }
      }
      const now = new Date();
      const doctors = await TelehealthDoctor.find({
        tenantId,
        active: true,
        specialty: recommendedSpecialty,
        availableSlots: { $gte: now },
      }).sort({ name: 1 }).limit(3);

      return NextResponse.json({
        success: true,
        data: triage,
        recommendation: {
          specialty: recommendedSpecialty,
          emergency: classification.urgency === "emergency",
          doctors,
        },
      }, { status: 201 });
    }

    if (module === "consultations") {
      if (!body.patientId || !body.doctorId || !body.scheduledAt) {
        return NextResponse.json({ success: false, error: "Patient, doctor, and scheduled time are required." }, { status: 400 });
      }
      const consultation = await TelehealthConsultation.create({ tenantId, ...body });
      await audit(tenantId, "consultation_scheduled", "consultation", String(consultation._id), "success", {}, body.actorId);
      return NextResponse.json({ success: true, data: consultation }, { status: 201 });
    }

    if (module === "prescriptions") {
      if (!body.consultationId || !body.patientId || !body.doctorId || !Array.isArray(body.medications) || !body.medications.length) {
        return NextResponse.json({ success: false, error: "Consultation, patient, doctor, and medications are required." }, { status: 400 });
      }
      const doctor = await TelehealthDoctor.findOne({ _id: body.doctorId, tenantId });
      if (!doctor) {
        return NextResponse.json({ success: false, error: "Doctor was not found in this tenant." }, { status: 404 });
      }
      const prescription = await TelehealthPrescription.create({
        tenantId,
        consultationId: body.consultationId,
        patientId: body.patientId,
        doctorId: body.doctorId,
        medications: body.medications,
        safetyChecks: { status: "PENDING_DETERMINISTIC_REVIEW", provider: body.safetyProvider || "NOT_CONFIGURED" },
      });
      await audit(tenantId, "prescription_draft_created", "prescription", String(prescription._id), "success", { nonPrescribing: true }, body.actorId);
      return NextResponse.json({ success: true, data: prescription }, { status: 201 });
    }

    return NextResponse.json({ success: false, error: "Unknown telehealth module." }, { status: 404 });
  } catch (error) {
    console.error("Telehealth POST failed:", error);
    return NextResponse.json({ success: false, error: error.message || "Failed to save telehealth data." }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    await connectDB();
    const { module } = await params;
    if (module !== "prescriptions") {
      return NextResponse.json({ success: false, error: "Only prescriptions support this action." }, { status: 404 });
    }
    const tenantId = await ensureTenant(request);
    const body = await request.json();
    if (!body.id || body.action !== "SIGN") {
      return NextResponse.json({ success: false, error: "Prescription id and SIGN action are required." }, { status: 400 });
    }
    const doctor = await TelehealthDoctor.findOne({ _id: body.doctorId, tenantId, verified: true });
    if (!doctor || doctor.licenseId !== body.signedByLicenseId) {
      await audit(tenantId, "prescription_sign_blocked", "prescription", body.id, "blocked", { reason: "license_not_verified" }, body.actorId);
      return NextResponse.json({ success: false, error: "Verified practitioner license required." }, { status: 403 });
    }
    if (!body.signature) {
      return NextResponse.json({ success: false, error: "Cryptographic signature is required." }, { status: 400 });
    }
    const prescription = await TelehealthPrescription.findOneAndUpdate(
      { _id: body.id, tenantId, status: "DRAFT" },
      { $set: { status: "SIGNED", signedByLicenseId: body.signedByLicenseId, signature: body.signature, signedAt: new Date() } },
      { new: true }
    );
    if (!prescription) {
      return NextResponse.json({ success: false, error: "Draft prescription was not found." }, { status: 404 });
    }
    await audit(tenantId, "prescription_signed", "prescription", body.id, "success", { licenseId: body.signedByLicenseId }, body.actorId);
    return NextResponse.json({ success: true, data: prescription });
  } catch (error) {
    console.error("Telehealth PATCH failed:", error);
    return NextResponse.json({ success: false, error: error.message || "Failed to update prescription." }, { status: 500 });
  }
}
