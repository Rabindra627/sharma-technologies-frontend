import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ensureTenant } from "@/lib/telehealth";
import TelehealthDoctor from "@/models/TelehealthDoctor";

export async function GET(request) {
  try {
    await connectDB();
    const tenantId = await ensureTenant(request);
    const { searchParams } = new URL(request.url);
    const department = searchParams.get("department");
    const filter = { tenantId, active: true, ...(department ? { department } : {}) };
    const doctors = await TelehealthDoctor.find(filter).sort({ department: 1, name: 1 });
    const departments = await TelehealthDoctor.distinct("department", { tenantId, active: true });
    return NextResponse.json({ success: true, data: doctors, departments: departments.filter(Boolean).sort() });
  } catch (error) {
    console.error("Telehealth departments GET failed:", error);
    return NextResponse.json({ success: false, error: "Failed to load departments." }, { status: 500 });
  }
}
